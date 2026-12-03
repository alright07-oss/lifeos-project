const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const User = require('../users/user.model');
const RefreshSession = require('./refreshSession.model');
const { hashToken, generateRandomToken, generateId } = require('../../utils/crypto');
const { enqueueEmail } = require('../../jobs/queues');
const { acquireLock, releaseLock, safeCacheDel } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');
const { logActivity } = require('../activity/activity.service');
const { DEMO_ACCOUNT, seedDemoData } = require('../../seeds/seedDemo');

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 8 : 12;
const googleClient = env.GOOGLE_CLIENT_ID ? new OAuth2Client(env.GOOGLE_CLIENT_ID) : null;

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

function getRefreshExpiryDate() {
  return new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
}

async function createSessionTokens(user, meta = {}, familyId = generateId()) {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRandomToken(40);
  const tokenHash = hashToken(rawRefreshToken);

  const session = await RefreshSession.create({
    userId: user._id,
    tokenHash,
    familyId,
    userAgent: (meta.userAgent || 'Unknown device').slice(0, 300),
    ipAddress: (meta.ipAddress || '').slice(0, 64),
    expiresAt: getRefreshExpiryDate(),
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    sessionId: session._id,
  };
}

async function register(payload, meta = {}) {
  const existing = await User.findOne({ email: payload.email }).lean();
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const rawVerifyToken = generateRandomToken(32);

  const user = await User.create({
    name: payload.name,
    email: payload.email,
    passwordHash,
    timezone: payload.timezone || 'UTC',
    isEmailVerified: false,
    emailVerificationTokenHash: hashToken(rawVerifyToken),
    emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    lastLoginAt: new Date(),
  });

  await enqueueEmail(
    'verify-email',
    {
      to: user.email,
      name: user.name,
      token: rawVerifyToken,
      verifyUrl: `${env.CLIENT_URL}/verify-email?token=${rawVerifyToken}`,
    },
    `email:verify:${user._id}:${Date.now()}`
  );

  const tokens = await createSessionTokens(user, meta);
  await logActivity({
    userId: user._id,
    action: 'USER_REGISTERED',
    entityType: 'USER',
    entityId: user._id,
    summary: 'Created LifeOS account',
  });

  return {
    user: user.toSafeJSON(),
    ...tokens,
  };
}

async function login({ email, password }, meta = {}) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();
  await safeCacheDel(cacheKeys.userProfile(String(user._id)));

  const tokens = await createSessionTokens(user, meta);

  return {
    user: user.toSafeJSON(),
    ...tokens,
  };
}

async function googleLogin({ idToken, timezone }, meta = {}) {
  if (!googleClient || !env.GOOGLE_CLIENT_ID) {
    throw ApiError.serviceUnavailable('Google OAuth is not configured');
  }

  let ticket;
  try {
    ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw ApiError.unauthorized('Invalid Google ID token');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.email || !payload.email_verified) {
    throw ApiError.unauthorized('Google account email is not verified');
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });

  if (!user) {
    user = await User.create({
      name: payload.name || email.split('@')[0],
      email,
      googleId: payload.sub,
      avatarUrl: payload.picture || '',
      isEmailVerified: true,
      timezone: timezone || 'UTC',
      lastLoginAt: new Date(),
    });
  } else {
    if (!user.googleId) user.googleId = payload.sub;
    if (!user.avatarUrl && payload.picture) user.avatarUrl = payload.picture;
    user.isEmailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
  }

  await safeCacheDel(cacheKeys.userProfile(String(user._id)));
  const tokens = await createSessionTokens(user, meta);

  return {
    user: user.toSafeJSON(),
    ...tokens,
  };
}

async function refreshTokens(rawRefreshToken, meta = {}) {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('Refresh token is missing');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const existingSession = await RefreshSession.findOne({ tokenHash });

  if (!existingSession) {
    throw ApiError.unauthorized('Invalid refresh session');
  }

  if (existingSession.revokedAt) {
    // Reuse detection: revoke entire token family immediately
    await RefreshSession.updateMany(
      { userId: existingSession.userId, familyId: existingSession.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw ApiError.unauthorized('Refresh token reuse detected. Please log in again.');
  }

  if (existingSession.expiresAt < new Date()) {
    existingSession.revokedAt = new Date();
    await existingSession.save();
    throw ApiError.unauthorized('Refresh session expired');
  }

  const lockKey = cacheKeys.refreshLock(String(existingSession._id));
  const lockToken = await acquireLock(lockKey, 4000);
  if (!lockToken) {
    throw ApiError.conflict('Concurrent token refresh in progress');
  }

  try {
    const user = await User.findById(existingSession.userId);
    if (!user) {
      throw ApiError.unauthorized('User account not found');
    }

    const accessToken = signAccessToken(user);
    const newRawRefreshToken = generateRandomToken(40);
    const newHash = hashToken(newRawRefreshToken);

    existingSession.revokedAt = new Date();
    existingSession.replacedByHash = newHash;
    existingSession.lastUsedAt = new Date();
    await existingSession.save();

    await RefreshSession.create({
      userId: user._id,
      tokenHash: newHash,
      familyId: existingSession.familyId,
      userAgent: (meta.userAgent || existingSession.userAgent).slice(0, 300),
      ipAddress: (meta.ipAddress || existingSession.ipAddress).slice(0, 64),
      expiresAt: getRefreshExpiryDate(),
    });

    return {
      user: user.toSafeJSON(),
      accessToken,
      refreshToken: newRawRefreshToken,
    };
  } finally {
    await releaseLock(lockKey, lockToken);
  }
}

async function logout(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await RefreshSession.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function logoutAll(userId) {
  await RefreshSession.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

async function listSessions(userId, currentRefreshToken) {
  const currentHash = currentRefreshToken ? hashToken(currentRefreshToken) : null;
  const sessions = await RefreshSession.find({
    userId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ lastUsedAt: -1 })
    .lean();

  return sessions.map((s) => ({
    id: s._id,
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    lastUsedAt: s.lastUsedAt,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    isCurrent: Boolean(currentHash && s.tokenHash === currentHash),
  }));
}

async function revokeSession(userId, sessionId) {
  const session = await RefreshSession.findOneAndUpdate(
    { _id: sessionId, userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
    { new: true }
  );
  if (!session) {
    throw ApiError.notFound('Active session not found');
  }
  return session;
}

async function verifyEmail(token) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

  if (!user) {
    throw ApiError.badRequest('Verification token is invalid or has expired');
  }

  user.isEmailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  await safeCacheDel(cacheKeys.userProfile(String(user._id)));

  return user.toSafeJSON();
}

async function resendVerification(email) {
  const user = await User.findOne({ email });
  if (!user || user.isEmailVerified) {
    return;
  }

  const rawVerifyToken = generateRandomToken(32);
  user.emailVerificationTokenHash = hashToken(rawVerifyToken);
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  await enqueueEmail(
    'verify-email',
    {
      to: user.email,
      name: user.name,
      token: rawVerifyToken,
      verifyUrl: `${env.CLIENT_URL}/verify-email?token=${rawVerifyToken}`,
    },
    `email:verify:${user._id}:${Date.now()}`
  );
}

async function forgotPassword(email) {
  const user = await User.findOne({ email });
  if (!user) {
    // Avoid user enumeration
    return;
  }

  const rawResetToken = generateRandomToken(32);
  user.passwordResetTokenHash = hashToken(rawResetToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save();

  await enqueueEmail(
    'reset-password',
    {
      to: user.email,
      name: user.name,
      token: rawResetToken,
      resetUrl: `${env.CLIENT_URL}/reset-password?token=${rawResetToken}`,
    },
    `email:reset:${user._id}:${Date.now()}`
  );
}

async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt +passwordHash');

  if (!user) {
    throw ApiError.badRequest('Password reset token is invalid or has expired');
  }

  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  // Revoke all active refresh sessions after password reset
  await RefreshSession.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  await safeCacheDel(cacheKeys.userProfile(String(user._id)));
}

async function demoLogin(meta = {}) {
  if (!env.ENABLE_DEMO_ACCOUNT) {
    throw ApiError.forbidden('Demo account login is disabled in this environment');
  }
  await seedDemoData({ reset: false });
  return login({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password }, meta);
}

module.exports = {
  register,
  login,
  demoLogin,
  googleLogin,
  refreshTokens,
  logout,
  logoutAll,
  listSessions,
  revokeSession,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
};

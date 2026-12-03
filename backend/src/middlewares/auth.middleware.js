const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const User = require('../modules/users/user.model');
const { safeCacheGet, safeCacheSet } = require('../config/redis');
const cacheKeys = require('../utils/cacheKeys');

async function loadUserForAuth(userId) {
  const key = cacheKeys.userProfile(userId);
  const cached = await safeCacheGet(key);
  if (cached) return cached;

  const user = await User.findById(userId)
    .select('_id name email timezone isEmailVerified avatarUrl preferences')
    .lean();

  if (user) {
    await safeCacheSet(key, user, 120);
  }
  return user;
}

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(ApiError.unauthorized('Authentication token is missing'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(ApiError.unauthorized('Authentication token is missing'));
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (!decoded || decoded.type !== 'access' || !decoded.sub) {
      return next(ApiError.unauthorized('Invalid authentication token'));
    }

    const user = await loadUserForAuth(decoded.sub);
    if (!user) {
      return next(ApiError.unauthorized('User account no longer exists'));
    }

    req.user = {
      id: String(user._id),
      _id: user._id,
      name: user.name,
      email: user.email,
      timezone: user.timezone || 'UTC',
      isEmailVerified: Boolean(user.isEmailVerified),
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireVerifiedEmail(req, res, next) {
  if (!req.user || !req.user.isEmailVerified) {
    return next(ApiError.forbidden('Please verify your email address before performing this action'));
  }
  return next();
}

module.exports = {
  requireAuth,
  requireVerifiedEmail,
};

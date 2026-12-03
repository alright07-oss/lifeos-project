const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const User = require('./user.model');
const RefreshSession = require('../auth/refreshSession.model');
const { uploadBuffer, deleteAsset } = require('../../config/cloudinary');
const { safeCacheDelByPrefix } = require('../../config/redis');
const cacheKeys = require('../../utils/cacheKeys');

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 8 : 12;

async function getProfile(userId) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.notFound('User not found');
  return user.toSafeJSON();
}

async function updateProfile(userId, updates) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.notFound('User not found');

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.timezone !== undefined) user.timezone = updates.timezone;
  if (updates.preferences) {
    user.preferences = {
      ...user.preferences.toObject(),
      ...updates.preferences,
    };
  }

  await user.save();
  await safeCacheDelByPrefix(cacheKeys.userPrefix(userId));
  return user.toSafeJSON();
}

async function uploadAvatar(userId, file) {
  if (!file || !file.buffer) {
    throw ApiError.badRequest('Avatar image file is required');
  }

  const user = await User.findById(userId).select('+avatarPublicId +passwordHash');
  if (!user) throw ApiError.notFound('User not found');

  const uploaded = await uploadBuffer(file.buffer, `lifeos/avatars/${userId}`);
  const previousPublicId = user.avatarPublicId;

  user.avatarUrl = uploaded.url;
  user.avatarPublicId = uploaded.publicId;
  await user.save();

  if (previousPublicId) {
    await deleteAsset(previousPublicId).catch(() => {});
  }

  await safeCacheDelByPrefix(cacheKeys.userPrefix(userId));
  return user.toSafeJSON();
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.notFound('User not found');

  if (!user.passwordHash) {
    throw ApiError.badRequest('This account uses Google Sign-In and does not have a local password');
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw ApiError.unauthorized('Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  await RefreshSession.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  await safeCacheDelByPrefix(cacheKeys.userPrefix(userId));
}

async function deleteAccount(userId, body = {}) {
  const user = await User.findById(userId).select('+passwordHash +avatarPublicId');
  if (!user) throw ApiError.notFound('User not found');

  if (user.passwordHash) {
    if (!body.password) {
      throw ApiError.badRequest('Password confirmation is required to delete your account');
    }
    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw ApiError.unauthorized('Incorrect password');
    }
  } else if (body.confirmText && body.confirmText !== 'DELETE') {
    throw ApiError.badRequest('Confirmation text must be DELETE');
  }

  if (user.avatarPublicId) {
    await deleteAsset(user.avatarPublicId).catch(() => {});
  }

  // Delete all user-scoped collections registered on Mongoose
  for (const modelName of mongoose.modelNames()) {
    if (modelName === 'User') continue;
    const Model = mongoose.model(modelName);
    if (Model.schema.path('userId')) {
      await Model.deleteMany({ userId: user._id });
    }
  }

  await User.deleteOne({ _id: user._id });
  await safeCacheDelByPrefix(cacheKeys.userPrefix(userId));
}

module.exports = {
  getProfile,
  updateProfile,
  uploadAvatar,
  changePassword,
  deleteAccount,
};

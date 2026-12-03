const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const { clearRefreshCookie } = require('../../utils/cookies');
const usersService = require('./users.service');

const getMe = asyncHandler(async (req, res) => {
  const user = await usersService.getProfile(req.user.id);
  return sendSuccess(res, {
    message: 'User profile fetched',
    data: { user },
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const user = await usersService.updateProfile(req.user.id, req.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: { user },
  });
});

const updateAvatar = asyncHandler(async (req, res) => {
  const user = await usersService.uploadAvatar(req.user.id, req.file);
  return sendSuccess(res, {
    message: 'Avatar updated successfully',
    data: { user },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  await usersService.changePassword(req.user.id, req.body);
  clearRefreshCookie(res);
  return sendSuccess(res, {
    message: 'Password changed successfully. Please log in again.',
    data: {},
  });
});

const deleteMe = asyncHandler(async (req, res) => {
  await usersService.deleteAccount(req.user.id, req.body || {});
  clearRefreshCookie(res);
  return sendSuccess(res, {
    message: 'Account deleted permanently',
    data: {},
  });
});

module.exports = {
  getMe,
  updateMe,
  updateAvatar,
  changePassword,
  deleteMe,
};

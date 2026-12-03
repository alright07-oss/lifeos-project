const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const {
  REFRESH_COOKIE_NAME,
  getRefreshCookieOptions,
  clearRefreshCookie,
} = require('../../utils/cookies');
const authService = require('./auth.service');
const User = require('../users/user.model');

function getRequestMeta(req) {
  return {
    userAgent: req.get('user-agent') || 'Unknown device',
    ipAddress: req.ip || req.socket?.remoteAddress || '',
  };
}

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, getRequestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, getRequestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendSuccess(res, {
    message: 'Logged in successfully',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

const googleLogin = asyncHandler(async (req, res) => {
  const result = await authService.googleLogin(req.body, getRequestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendSuccess(res, {
    message: 'Google authentication successful',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

const demoLogin = asyncHandler(async (req, res) => {
  const result = await authService.demoLogin(getRequestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendSuccess(res, {
    message: 'Signed in with demo account',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.refreshTokens(rawToken, getRequestMeta(req));
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  return sendSuccess(res, {
    message: 'Tokens refreshed successfully',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout(rawToken);
  clearRefreshCookie(res);
  return sendSuccess(res, {
    message: 'Logged out successfully',
    data: {},
  });
});

const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user.id);
  clearRefreshCookie(res);
  return sendSuccess(res, {
    message: 'Logged out from all devices',
    data: {},
  });
});

const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('+passwordHash');
  return sendSuccess(res, {
    message: 'Current user fetched',
    data: { user: user ? user.toSafeJSON() : null },
  });
});

const sessions = asyncHandler(async (req, res) => {
  const list = await authService.listSessions(req.user.id, req.cookies?.[REFRESH_COOKIE_NAME]);
  return sendSuccess(res, {
    message: 'Active sessions fetched',
    data: { sessions: list },
  });
});

const revokeSession = asyncHandler(async (req, res) => {
  await authService.revokeSession(req.user.id, req.params.sessionId);
  return sendSuccess(res, {
    message: 'Session revoked successfully',
    data: {},
  });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const user = await authService.verifyEmail(req.body.token);
  return sendSuccess(res, {
    message: 'Email verified successfully',
    data: { user },
  });
});

const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerification(req.body.email);
  return sendSuccess(res, {
    message: 'If the account exists and is unverified, a verification email has been queued',
    data: {},
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  return sendSuccess(res, {
    message: 'If an account matches that email, a password reset link has been queued',
    data: {},
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  return sendSuccess(res, {
    message: 'Password reset successfully. Please log in with your new password.',
    data: {},
  });
});

module.exports = {
  register,
  login,
  demoLogin,
  googleLogin,
  refresh,
  logout,
  logoutAll,
  me,
  sessions,
  revokeSession,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
};

const express = require('express');
const controller = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const { requireAuth } = require('../../middlewares/auth.middleware');
const { authLimiter } = require('../../middlewares/rateLimit.middleware');
const { verifyAllowedOrigin } = require('../../middlewares/csrf.middleware');
const {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  revokeSessionSchema,
} = require('./auth.validator');

const router = express.Router();

router.post('/register', authLimiter(), validate(registerSchema), controller.register);
router.post('/login', authLimiter(), validate(loginSchema), controller.login);
router.post('/demo-login', authLimiter(), controller.demoLogin);
router.post('/google', authLimiter(), validate(googleAuthSchema), controller.googleLogin);
router.post('/refresh', verifyAllowedOrigin, authLimiter(), controller.refresh);
router.post('/logout', verifyAllowedOrigin, controller.logout);
router.post('/logout-all', requireAuth, controller.logoutAll);
router.post('/verify-email', validate(verifyEmailSchema), controller.verifyEmail);
router.post('/resend-verification', authLimiter(), validate(resendVerificationSchema), controller.resendVerification);
router.post('/forgot-password', authLimiter(), validate(forgotPasswordSchema), controller.forgotPassword);
router.post('/reset-password', authLimiter(), validate(resetPasswordSchema), controller.resetPassword);

router.get('/me', requireAuth, controller.me);
router.get('/sessions', requireAuth, controller.sessions);
router.delete('/sessions/:sessionId', requireAuth, validate(revokeSessionSchema), controller.revokeSession);

module.exports = router;

const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Validates Origin/Referer for cookie-authenticated endpoints (refresh, logout)
 * to defend against cross-site request forgery when SameSite=None is used in production.
 */
function verifyAllowedOrigin(req, res, next) {
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (!originHeader && !refererHeader) {
    return next();
  }

  const allowedOrigins = env.CLIENT_URL.split(',').map((o) => o.trim().replace(/\/$/, ''));

  let requestOrigin = originHeader;
  if (!requestOrigin && refererHeader) {
    try {
      requestOrigin = new URL(refererHeader).origin;
    } catch {
      return next(ApiError.forbidden('Invalid request referer'));
    }
  }

  const normalized = (requestOrigin || '').replace(/\/$/, '');
  if (!allowedOrigins.includes(normalized)) {
    return next(ApiError.forbidden('Cross-origin cookie request rejected'));
  }

  return next();
}

module.exports = { verifyAllowedOrigin };

const cacheKeys = {
  userPrefix: (userId) => `lifeos:user:${userId}:`,
  userProfile: (userId) => `lifeos:user:${userId}:profile`,
  dashboardSummary: (userId, dateKey) => `lifeos:user:${userId}:dashboard:${dateKey}`,
  dashboardPrefix: (userId) => `lifeos:user:${userId}:dashboard:`,
  analytics: (userId, scope, range) => `lifeos:user:${userId}:analytics:${scope}:${range}`,
  analyticsPrefix: (userId) => `lifeos:user:${userId}:analytics:`,
  focusLock: (userId) => `lifeos:lock:focus:${userId}`,
  refreshLock: (sessionId) => `lifeos:lock:refresh:${sessionId}`,
};

module.exports = cacheKeys;

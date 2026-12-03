const { rateLimit, MemoryStore } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { getRedisClient, isRedisReady } = require('../config/redis');
const env = require('../config/env');

class HybridRateLimitStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.memoryStore = new MemoryStore();
    this.redisStore = null;
    this.options = null;
  }

  init(options) {
    this.options = options;
    this.memoryStore.init(options);
  }

  getActiveStore() {
    if (env.REDIS_ENABLED && isRedisReady()) {
      if (!this.redisStore) {
        const client = getRedisClient();
        this.redisStore = new RedisStore({
          sendCommand: (...args) => client.call(...args),
          prefix: `rl:${this.prefix}:`,
        });
        if (typeof this.redisStore.init === 'function' && this.options) {
          this.redisStore.init(this.options);
        }
      }
      return this.redisStore;
    }
    return this.memoryStore;
  }

  increment(key) {
    return this.getActiveStore().increment(key);
  }

  decrement(key) {
    return this.getActiveStore().decrement(key);
  }

  resetKey(key) {
    return this.getActiveStore().resetKey(key);
  }
}

function buildLimiter({ windowMs, max, message, prefix }) {
  return rateLimit({
    windowMs,
    max: env.NODE_ENV === 'test' ? Math.max(max, 1000) : max,
    standardHeaders: true,
    legacyHeaders: false,
    store: new HybridRateLimitStore(prefix),
    message: {
      success: false,
      message,
      errors: [],
    },
  });
}

const apiLimiter = () =>
  buildLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: 'Too many requests from this IP, please try again later.',
    prefix: 'api',
  });

const authLimiter = () =>
  buildLimiter({
    windowMs: 15 * 60 * 1000,
    max: 25,
    message: 'Too many authentication attempts, please try again later.',
    prefix: 'auth',
  });

module.exports = {
  buildLimiter,
  apiLimiter,
  authLimiter,
};

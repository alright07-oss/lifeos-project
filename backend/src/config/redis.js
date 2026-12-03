const Redis = require('ioredis');
const env = require('./env');
const logger = require('./logger');

let redisClient = null;
let isRedisAvailable = false;

// Ephemeral fallback store used when Redis is disabled (e.g., unit tests without Redis)
const memoryFallback = new Map();

function createRedisClient(overrides = {}) {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 10) {
        logger.warn('Redis max retry attempts reached; operating in degraded fallback mode');
        return null;
      }
      return Math.min(times * 200, 3000);
    },
    ...overrides,
  });

  client.on('ready', () => {
    isRedisAvailable = true;
    logger.info('Redis client ready');
  });

  client.on('error', (err) => {
    isRedisAvailable = false;
    logger.warn({ err: err.message }, 'Redis error (graceful fallback active)');
  });

  client.on('close', () => {
    isRedisAvailable = false;
  });

  return client;
}

async function initRedis() {
  if (!env.REDIS_ENABLED) {
    logger.info('Redis disabled by configuration; using in-memory fallback');
    return null;
  }
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  try {
    if (redisClient.status === 'wait') {
      await redisClient.connect();
    }
    isRedisAvailable = redisClient.status === 'ready';
  } catch (err) {
    isRedisAvailable = false;
    logger.warn({ err: err.message }, 'Unable to connect to Redis on startup; continuing without cache');
  }
  return redisClient;
}

function getRedisClient() {
  return redisClient;
}

function getBullMQConnection() {
  if (!env.REDIS_ENABLED) return null;
  return {
    url: env.REDIS_URL,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  };
}

function isRedisReady() {
  return Boolean(redisClient && isRedisAvailable && redisClient.status === 'ready');
}

async function safeCacheGet(key) {
  try {
    if (isRedisReady()) {
      const raw = await redisClient.get(key);
      return raw ? JSON.parse(raw) : null;
    }
    if (!env.REDIS_ENABLED) {
      const entry = memoryFallback.get(key);
      if (!entry) return null;
      if (entry.expiresAt && entry.expiresAt < Date.now()) {
        memoryFallback.delete(key);
        return null;
      }
      return entry.value;
    }
  } catch (err) {
    logger.warn({ err: err.message, key }, 'Redis GET failed');
  }
  return null;
}

async function safeCacheSet(key, value, ttlSeconds = 120) {
  try {
    if (isRedisReady()) {
      await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return true;
    }
    if (!env.REDIS_ENABLED) {
      memoryFallback.set(key, {
        value,
        expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : null,
      });
      return true;
    }
  } catch (err) {
    logger.warn({ err: err.message, key }, 'Redis SET failed');
  }
  return false;
}

async function safeCacheDel(...keys) {
  const flat = keys.flat().filter(Boolean);
  if (!flat.length) return;
  try {
    if (isRedisReady()) {
      await redisClient.del(...flat);
    } else if (!env.REDIS_ENABLED) {
      flat.forEach((k) => memoryFallback.delete(k));
    }
  } catch (err) {
    logger.warn({ err: err.message, keys: flat }, 'Redis DEL failed');
  }
}

async function safeCacheDelByPrefix(prefix) {
  try {
    if (isRedisReady()) {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await redisClient.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length) {
          await redisClient.del(...keys);
        }
      } while (cursor !== '0');
    } else if (!env.REDIS_ENABLED) {
      for (const k of memoryFallback.keys()) {
        if (k.startsWith(prefix)) memoryFallback.delete(k);
      }
    }
  } catch (err) {
    logger.warn({ err: err.message, prefix }, 'Redis prefix invalidation failed');
  }
}

async function acquireLock(lockKey, ttlMs = 5000) {
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    if (isRedisReady()) {
      const ok = await redisClient.set(lockKey, token, 'PX', ttlMs, 'NX');
      return ok === 'OK' ? token : null;
    }
    if (!env.REDIS_ENABLED) {
      const existing = memoryFallback.get(lockKey);
      if (existing && existing.expiresAt > Date.now()) return null;
      memoryFallback.set(lockKey, { value: token, expiresAt: Date.now() + ttlMs });
      return token;
    }
    // If Redis is enabled but unreachable, fail open for non-critical locks only if DB unique index protects invariant
    return token;
  } catch (err) {
    logger.warn({ err: err.message, lockKey }, 'Redis lock acquire failed');
    return token;
  }
}

async function releaseLock(lockKey, token) {
  if (!token) return;
  try {
    if (isRedisReady()) {
      const script = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;
      await redisClient.eval(script, 1, lockKey, token);
    } else if (!env.REDIS_ENABLED) {
      const existing = memoryFallback.get(lockKey);
      if (existing && existing.value === token) {
        memoryFallback.delete(lockKey);
      }
    }
  } catch (err) {
    logger.warn({ err: err.message, lockKey }, 'Redis lock release failed');
  }
}

async function closeRedis() {
  memoryFallback.clear();
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
    isRedisAvailable = false;
  }
}

module.exports = {
  createRedisClient,
  initRedis,
  getRedisClient,
  getBullMQConnection,
  isRedisReady,
  safeCacheGet,
  safeCacheSet,
  safeCacheDel,
  safeCacheDelByPrefix,
  acquireLock,
  releaseLock,
  closeRedis,
};

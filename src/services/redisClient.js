const { createClient } = require("redis");
require("dotenv").config({ path: `${process.cwd()}/.env` });

const redisPassword = process.env.REDIS_CACHE_PASSWORD;
const redisHost = process.env.REDIS_CACHE_HOST || "localhost";
const redisPort = process.env.REDIS_CACHE_PORT || 6379;

let client = null;
let isConnecting = false;

async function getRedisClient() {
  if (client && client.isOpen) {
    return client;
  }
  if (!client) {
    client = createClient({
      password: redisPassword || undefined,
      socket: {
        host: redisHost,
        port: Number(redisPort),
      },
    });

    client.on("error", (err) => {
      console.warn("Redis client warning/error:", err.message);
    });
  }

  if (!client.isOpen && !isConnecting) {
    isConnecting = true;
    try {
      await client.connect();
    } catch (err) {
      console.warn("Could not connect to Redis:", err.message);
    } finally {
      isConnecting = false;
    }
  }

  return client;
}

async function invalidateEventsCache() {
  try {
    const redis = await getRedisClient();
    if (redis && redis.isOpen) {
      await redis.del("events");
      console.log("Redis cache key 'events' invalidated");
    }
  } catch (err) {
    console.warn("Failed to invalidate events cache:", err.message);
  }
}

module.exports = {
  getRedisClient,
  invalidateEventsCache,
};

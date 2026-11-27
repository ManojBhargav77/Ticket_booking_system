const { getRedisClient } = require("../services/redisClient");

module.exports = async (req, res, next) => {
  try {
    const client = await getRedisClient();

    if (!client || !client.isOpen) {
      return next();
    }

    const eventsData = await client.get("events");
    if (eventsData) {
      return res.status(200).json({
        status: "success",
        message: "Events data fetched successfully from cache",
        data: JSON.parse(eventsData),
      });
    }

    req.redisClient = client;
    return next();
  } catch (error) {
    console.warn("Redis cache read skipped:", error.message);
    return next();
  }
};

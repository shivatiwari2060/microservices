const invalidatePostCache = async (req, input) => {
  const cacheKey = `posts:${input}`;
  // Delete the specific post cache if input is provided
  if (input) {
    await req.redisClient.del(cacheKey);
    return;
  }
  const keys = await req.redisClient.keys("posts:*");
  if (keys.length > 0) {
    await req.redisClient.del(keys);
  }
};

module.exports = { invalidatePostCache };

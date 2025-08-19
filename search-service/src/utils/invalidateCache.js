const invalidateSearchCache = async (req, input) => {
  const cacheKey = `search:${input}`;
  // Delete the specific search cache if input is provided
  if (input) {
    await req.redisClient.del(cacheKey);
    return;
  }
  const keys = await req.redisClient.keys("search:*");
  if (keys.length > 0) {
    await req.redisClient.del(keys);
  }
};

module.exports = {
  invalidateSearchCache,
};

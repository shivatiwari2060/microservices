const Search = require("../models/Search");
const { invalidateSearchCache } = require("../utils/invalidateCache");

const logger = require("../utils/logger");

const searchPostController = async (req, res) => {
  logger.info("Search endpoint hit !");
  try {
    const { query } = req.query;
    if (!query || query.trim() === "") {
      logger.warn("Empty search query received");
      return res.status(400).json({
        success: false,
        message: "Search query cannot be empty",
      });
    }

    const searchResults = await Search.find(
      {
        $text: { $search: query },
      },
      {
        score: { $meta: "textScore" },
      }
    )
      .sort({
        score: { $meta: "textScore" },
      })
      .limit(10);

    // invalidate the search cache
    await invalidateSearchCache(req, query);
    res.status(200).json({
      success: true,
      message: "Search results fetched successfully",
      data: searchResults,
    });
  } catch (error) {
    logger.error("Error in searchPostController:", error);
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

module.exports = {
  searchPostController,
};

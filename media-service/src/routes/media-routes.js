const express = require("express");
const upload = require("../middleware/multer");
const { uploadMedia, getAllMedia } = require("../controllers/media-controller");
const { authenticateRequest } = require("../middleware/authMiddleware");
const logger = require("../utils/logger");
const multer = require("multer");

const router = express.Router();
// Route to handle media upload
router.post(
  "/upload",
  authenticateRequest,
  async (req, res, next) => {
    upload(req, res, function (error) {
      if (error instanceof multer.MulterError) {
        logger.error("Error in multer middleware:", error);
        return res.status(400).json({
          success: false,
          message: error.message || "Multer error occurred",
          stack: error.stack,
        });
      } else if (error) {
        logger.error("Error in upload middleware:", error);
        return res.status(500).json({
          success: false,
          message: "Internal server error",
          stack: error.stack,
        });
      }
      if (!req.file) {
        logger.error("No file uploaded");
        return res.status(400).json({
          success: false,
          message: "No file uploaded",
        });
      }
      next();
    });
  },
  uploadMedia
);
// Route to fetch all media files
router.get(
  "/all",
  authenticateRequest,
  async (req, res) => {
    try {
      logger.info("Fetching all media files");
      const mediaFiles = await getAllMedia(req, res);
      res.status(200).json({
        success: true,
        message: "Media files fetched successfully",
        data: mediaFiles,
      });
    } catch (error) {
      logger.error("Error fetching media files:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  },
  getAllMedia
);
module.exports = router;

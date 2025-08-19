const Media = require("../models/Media");
const { uploadMediaToCloudinary } = require("../utils/cloudinary");
const logger = require("../utils/logger");

const uploadMedia = async (req, res) => {
  logger.info("Starting the media upload process");
  try {
    if (!req.file) {
      logger.error("No file uploaded !");
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }
    const { originalname, mimetype, buffer } = req.file;
    const userId = req.user.userId;
    logger.info(`File details: name=${originalname} and type=${mimetype}`);
    logger.info("Uploading to cloudinary starting ...");
    const cloudinaryUploadResult = await uploadMediaToCloudinary(req.file);
    logger.info(
      `Cloudinary upload successfully with public ID:${cloudinaryUploadResult.public_id}`
    );
    const newlyCreatedMedia = new Media({
      publicId: cloudinaryUploadResult.public_id,
      originalName: originalname,
      mimeType: mimetype,
      url: cloudinaryUploadResult.secure_url,
      userId,
    });
    await newlyCreatedMedia.save();
    logger.info("Media saved to database successfully");
    res.status(201).json({
      success: true,
      message: "Media uploaded to cloudinary successfully",
      data: {
        id: newlyCreatedMedia._id,
        publicId: newlyCreatedMedia.publicId,
        originalName: newlyCreatedMedia.originalName,
        mimeType: newlyCreatedMedia.mimeType,
        url: newlyCreatedMedia.url,
        userId: newlyCreatedMedia.userId,
      },
    });
  } catch (error) {
    logger.error("Error uploading media:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getAllMedia = async (req, res) => {
  try {
    logger.info("Fetching all medias files");

    const mediaFiles = await Media.find({});

    return res.status(200).json({
      success: true,
      message: "Media files fetched successfully",
      data: mediaFiles,
    });
  } catch (error) {
    logger.error("Error fetching media:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
module.exports = { uploadMedia, getAllMedia };

require("dotenv").config();

const cloudinary = require("cloudinary").v2;
const logger = require("./logger");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadMediaToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const uploaderStream = cloudinary.uploader.upload_stream(
      {
        resource_type: "auto",
      },
      (error, result) => {
        if (error) {
          logger.error("Cloudinary upload error:", error);
          return reject(error);
        } else {
          logger.info("Media uploaded to cloudinary:", result);
          return resolve(result);
        }
      }
    );
    uploaderStream.end(file.buffer);
  });
};

const deleteMediaFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    if (result.result === "ok") {
      logger.info("Media deleted from Cloudinary:", publicId);
    } else {
      logger.warn("Media deletion failed or not found:", publicId, result);
    }
    return result;
  } catch (error) {
    logger.error("Error deleting media from Cloudinary:", error);
    throw error;
  }
};

module.exports = { uploadMediaToCloudinary, deleteMediaFromCloudinary };

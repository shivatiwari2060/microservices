const Media = require("../models/Media");
const { deleteMediaFromCloudinary } = require("../utils/cloudinary");
const logger = require("../utils/logger");

const handlePostDeleted = async (event) => {
  console.log(event, " event in media service");
  const { postId, mediaIds } = event;
  try {
    mediaToDelete = await Media.find({
      _id: { $in: mediaIds },
    });
    for (const media of mediaToDelete) {
      await deleteMediaFromCloudinary(media.publicId);
      await Media.findByIdAndDelete(media._id);
      logger.info(
        `Media with ID ${media._id} deleted successfuly with the post deletection with the postId ${postId}`
      );
    }
    logger.info(`Processed deletion of media for post id ${postId}`);
  } catch (error) {
    logger.error("Error handling post deleted event:", error);
  }
};
module.exports = {
  handlePostDeleted,
};

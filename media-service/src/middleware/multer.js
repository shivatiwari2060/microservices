const multer = require("multer");
const logger = require("../utils/logger");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit
  },
}).single("file");

module.exports = upload;

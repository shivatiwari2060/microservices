const express = require("express");

const { searchPostController } = require("../controllers/search-controller");
const { authenticateRequest } = require("../middleware/authMiddleware");

const router = express.Router();
// Search route
router.use(authenticateRequest);
router.get("/posts", searchPostController);

module.exports = router;

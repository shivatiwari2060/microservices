const express = require("express");
const router = express.Router();
const {
  createPost,
  getPosts,
  getSinglePost,
  updatePost,
  deletePost,
  likePosts,
  addComment,
  editComment,
} = require("../controllers/post-controller");
const { authenticateRequest } = require("../middleware/authMiddleware");
const redis = require("../utils/redis");
// middleware -> this will tell if the user is authorized or not
router.use(authenticateRequest);
router.post("/create-post", createPost);
router.get(
  "/all-posts",
  (req, res, next) => {
    req.redisClient = redis;
    next();
  },
  getPosts
);
router.get("/single-post/:postId", getSinglePost);
router.patch("/update-post/:postId", updatePost);
router.patch("/like-posts/:postId", likePosts);
router.post("/comment-posts/:postId", addComment);
router.delete("/delete-post/:postId", deletePost);
router.patch("/update-post/:postId/:commentId", editComment);

module.exports = router;

const logger = require("../utils/logger");
const Post = require("../models/Post");
const { validateCreatePost } = require("../middleware/validateCreatePost");
const { invalidatePostCache } = require("../utils/invalidateCache");
const { publishEvent } = require("../utils/rabbitmq");

const createPost = async (req, res) => {
  logger.info("Creating a new post");
  try {
    const { content, mediaIds } = req.body;
    if (!content || content.trim === "") {
      return res.status(400).json({
        success: false,
        message: "Content is required to create a post",
      });
    }
    // Validate the request body
    const { error } = validateCreatePost(req.body);
    if (error) {
      logger.error(`Validation error: ${error.details[0].message}`);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    // Check if the user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: "Unathorized user,Please login to create a post",
      });
    }

    const newPost = new Post({
      user: req.user.userId,
      content,
      mediaIds: mediaIds ? mediaIds : [],
    });
    await newPost.save();
    // publish post created event to rabbitmq to search service
    await publishEvent("post.created", {
      postId: newPost._id,
      userId: newPost.user.toString(),
      content: newPost.content,
      createdAt: newPost.createdAt, 
    });

    // publish post created event to search service
    await publishEvent("search.post.created", {
      postId: newPost._id.toString(),
      userId: req.user.userId,
      content: newPost.content,
      createdAt: newPost.createdAt,
    });

    // Invalidate the cache for posts
    await invalidatePostCache(req, newPost._id.toString());
    logger.info(`Post created successfully:`, newPost);
    res.status(201).json({
      success: true,
      message: "Post created successfully",
      post: newPost,
    });
  } catch (error) {
    logger.error(`Error creating post: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error creating post",
    });
  }
};

const getPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const startIndex = (page - 1) * limit;
    const cacheKey = `posts:page:${page}:limit:${limit}`;
    const cachedPosts = await req.redisClient.get(cacheKey);
    if (cachedPosts) {
      logger.info(`Posts fetched from cache for page ${page}`);
      return res.status(200).json({
        success: true,
        message: "Posts fetched from cache",
        posts: JSON.parse(cachedPosts),
      });
    }
    const posts = await Post.find({})
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);

    const totalNoOfPosts = await Post.countDocuments();
    const result = {
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalNoOfPosts / limit),
      totalPosts: totalNoOfPosts,
    };

    // save your posts in redis cache
    await req.redisClient.setex(cacheKey, 300, JSON.stringify(result));

    res.status(200).json({
      success: true,
      message: "Posts fetched successfully",
      posts: result.posts,
      currentPage: result.currentPage,
      totalPages: result.totalPages,
      totalPosts: result.totalPosts,
    });
  } catch (error) {
    logger.error(`Error fetching posts: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error fetching posts",
    });
  }
};

const getSinglePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const cacheKey = `post:${postId}`;
    cachedPost = await req.redisClient.get(cacheKey);
    if (cachedPost) {
      logger.info(`Post fetched from cache: ${postId}`);
      return res.status(200).json({
        success: true,
        message: "Post fetched from cache",
        post: JSON.parse(cachedPost),
      });
    }
    const singlePost = await Post.findById(postId);

    console.log(singlePost);

    if (!singlePost) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    // save your post in redis cache
    await req.redisClient.setex(cacheKey, 3600, JSON.stringify(singlePost));
    logger.info(`Post fetched successfully:${postId}`);
    res.status(200).json({
      success: true,
      message: "Post fetched successfully",
      post: singlePost,
    });
  } catch (error) {
    logger.error(`Error fetching post: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error fetching post",
    });
  }
};
const updatePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { content, mediaIds } = req.body;
    if (!content || content.trim() === " ") {
      return res.status(400).json({
        success: false,
        message: "Content is required to update a post",
      });
    }
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    const { error } = validateCreatePost(req.body);
    if (error) {
      logger.error(`Validation error: ${error.details[0].message}`);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    // Check if the user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized user,Please login to update a post",
      });
    }
    // Check if the user is the owner of the post
    if (post.user.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this post",
      });
    }
    post.content = content;
    post.mediaIds = mediaIds ? mediaIds : [];
    post.updatedAt = new Date();
    await post.save();
    // Invalidate the cache for posts
    await invalidatePostCache(req, postId);
    logger.info(`Post updated successfully: ${postId}`);
    res.status(200).json({
      success: true,
      message: "Post updated successfully",
      updatedPost: post,
    });
  } catch (error) {
    logger.error(`Error updating post: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error updating post",
    });
  }
};

const deletePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    // Check if the user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: "Unathorized user,Please login to delete a post",
      });
    }
    // Check if the user is the owner of the post
    if (post.user.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this post",
      });
    }
    const deletedPost = await Post.findByIdAndDelete(postId);
    if (!deletedPost) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    // publish post deleted event to rabbitmq
    await publishEvent("post.deleted", {
      postId: deletedPost._id,
      userId: req.user.userId,
      mediaIds: deletedPost.mediaIds,
    });
    // Invalidate the cache for posts
    await invalidatePostCache(req, postId);
    logger.info(`Post deleted successfully:${postId}`);
    res.status(200).json({
      success: true,
      message: "Post deleted successfully",
    });
  } catch (error) {
    logger.error(`Error deleting post: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error deleting post",
    });
  }
};

const likePosts = async (req, res) => {
  try {
    const { postId } = req.params;
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    const userId = req.user.userId;
    if (post.likes.includes(userId)) {
      // user is already liked the post
      post.likes = post.likes.filter((like) => like.toString() !== userId);
      await post.save();
    } else {
      // user is liking the post
      post.likes.push(userId);
      await post.save();
    }
    logger.info(`Post liked successfully: ${postId}`);
    res.status(200).json({
      success: true,
      message: "Post liked successfully",
      post,
      likes: post.likes.length,
    });
  } catch (error) {
    logger.error(`Error liking post: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error liking post",
    });
  }
};
const addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    console.log(`Adding comment to post: ${postId}`);

    const { content } = req.body;

    if (!content || content.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Content is required to add a comment",
      });
    }
    // Check if the user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized user,Please login to add a comment",
      });
    }
    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    const comment = {
      user: req.user.userId,
      content,
      createdAt: new Date(),
    };
    post.Comments.push(comment);
    await post.save();
    logger.info(`Comment added successfully to post: ${postId}`);
    res.status(201).json({
      success: true,
      message: "Comment added successfully",
      post,
      newComment: comment,
    });
  } catch (error) {
    logger.error(`Error adding comment: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error adding comment",
    });
  }
};
const editComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { content } = req.body;
    const { error } = validateCreatePost(req.body);
    if (error) {
      logger.error(`Validation error: ${error.details[0].message}`);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }
    const comment = post.Comments.id(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found",
      });
    }
    if (!content || content.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Content is required to edit a comment",
      });
    }
    // Check if the user is authenticated
    if (!req.user || !req.user.userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized user,Please login to edit a comment",
      });
    }
    // Check if the user is the owner of the comment
    if (comment.user.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to edit this comment",
      });
    }
    comment.content = content;
    comment.updatedAt = new Date();
    await post.save();
    logger.info(`Comment edited successfully: ${commentId}`);
    res.status(200).json({
      success: true,
      message: "Comment edited successfully",
      updatedComment: comment,
    });
  } catch (error) {
    logger.error(`Error editing comment: ${error.message}`);
    res.status(500).json({
      success: false,
      message: "Error editing comment",
    });
  }
};

module.exports = {
  createPost,
  getPosts,
  getSinglePost,
  updatePost,
  deletePost,
  likePosts,
  addComment,
  editComment,
};

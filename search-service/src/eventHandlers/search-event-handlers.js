const Search = require("../models/Search");

async function handlePostCreated(event) {
  try {
    const newsearchPost = new Search({
      postId: event.postId,
      userId: event.userId,
      content: event.content,
      createdAt: event.createdAt,
    });
    await newsearchPost.save();
    console.log("Post created event handled successfully:", newsearchPost);
  } catch (error) {
    console.error("Error handling post created event:", error);
  }
}

async function handlePostDeleted(event) {
  try {
    const deletedPost = await Search.findOneAndDelete({ postId: event.postId });
    if (deletedPost) {
      console.log("Post deleted event handled successfully:", deletedPost);
    } else {
      console.warn("Post not found for deletion:", event.postId);
    }
  } catch (error) {
    console.error("Error handling post deleted event:", error);
  }
}

module.exports = {
  handlePostCreated,
  handlePostDeleted,
};

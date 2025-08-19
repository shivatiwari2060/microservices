import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { postApi } from "../api/postApi";

const Posts = () => {
  const { logout } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mediaUrls, setMediaUrls] = useState({}); // Store resolved media URLs

  useEffect(() => {
    fetchAllPosts();
  }, []);

  // Function to fetch media URLs from your media endpoint
  const fetchMediaUrls = async () => {
    try {
      const response = await fetch("http://localhost:3000/v1/media/all", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`, // Adjust based on your auth setup
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch media: ${response.status}`);
      }

      const mediaData = await response.json();
      console.log("Fetched media data:", mediaData);

      // Create a mapping of mediaId to actual Cloudinary URL
      const urlMapping = {};

      // Handle different possible response structures for media endpoint
      let mediaArray = [];
      if (Array.isArray(mediaData)) {
        mediaArray = mediaData;
      } else if (mediaData.media && Array.isArray(mediaData.media)) {
        mediaArray = mediaData.media;
      } else if (mediaData.data && Array.isArray(mediaData.data)) {
        mediaArray = mediaData.data;
      }

      mediaArray.forEach((media) => {
        // Assuming your media objects have an id/mediaId and a cloudinary URL or public_id
        // Adjust these field names based on your actual API response structure
        const mediaId = media._id || media.id || media.mediaId;

        // If your API returns the full Cloudinary URL
        if (media.url || media.cloudinaryUrl) {
          urlMapping[mediaId] = media.url || media.cloudinaryUrl;
        }
        // If your API returns the Cloudinary public_id
        else if (
          media.publicId ||
          media.public_id ||
          media.cloudinaryPublicId
        ) {
          const publicId =
            media.publicId || media.public_id || media.cloudinaryPublicId;
          urlMapping[
            mediaId
          ] = `https://res.cloudinary.com/shiva1/image/upload/${publicId}`;
        }
        // If your API returns cloudinary response data
        else if (media.cloudinary && media.cloudinary.public_id) {
          urlMapping[
            mediaId
          ] = `https://res.cloudinary.com/shiva1/image/upload/${media.cloudinary.public_id}`;
        }
      });

      console.log("Media URL mapping:", urlMapping);
      setMediaUrls(urlMapping);
      return urlMapping;
    } catch (error) {
      console.error("Error fetching media URLs:", error);
      return {};
    }
  };

  const fetchAllPosts = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch both posts and media URLs
      const [postsData, mediaMapping] = await Promise.all([
        postApi(),
        fetchMediaUrls(),
      ]);

      console.log("Fetched posts:", JSON.stringify(postsData));

      if (!postsData) {
        console.error("No data received");
        setPosts([]);
        return;
      }

      let postsArray = [];

      // Handle different possible response structures
      if (Array.isArray(postsData)) {
        postsArray = postsData;
      } else if (postsData.posts && Array.isArray(postsData.posts.posts)) {
        postsArray = postsData.posts.posts;
      } else if (Array.isArray(postsData.posts)) {
        postsArray = postsData.posts;
      } else if (Array.isArray(postsData.Posts)) {
        postsArray = postsData.Posts;
      } else {
        postsArray = [];
        console.error("Posts data has unexpected structure:", postsData);
      }

      setPosts(postsArray);
      console.log("Setting posts:", postsArray);

      // Debug: Log the media URL mapping
      postsArray.forEach((post, index) => {
        if (post.mediaIds && post.mediaIds.length > 0) {
          console.log(`Post ${index + 1} mediaIds:`, post.mediaIds);
          post.mediaIds.forEach((mediaId, mediaIndex) => {
            const resolvedUrl = mediaMapping[mediaId];
            console.log(`  Media ${mediaIndex + 1} ID:`, mediaId);
            console.log(`  Resolved URL:`, resolvedUrl || "NOT FOUND");
          });
        }
      });
    } catch (error) {
      console.error("Error fetching posts:", error);
      setError("Failed to fetch posts");
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "No date";
    try {
      return new Date(dateString).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateString;
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">Posts</h1>
          <button
            onClick={logout}
            className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
          >
            Logout
          </button>
        </div>
        <p>Loading posts...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Posts</h1>
        <button
          onClick={logout}
          className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
        >
          Logout
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {posts.length === 0 ? (
        <p className="text-gray-500">No posts available.</p>
      ) : (
        <div className="space-y-4">
          {posts.map((post, index) => (
            <div
              key={post._id || post.id || index}
              className="border border-gray-200 p-6 rounded-lg shadow-sm bg-white"
            >
              <div className="mb-3">
                <h2 className="text-xl font-semibold text-gray-800 mb-2">
                  {post.title || `Post ${index + 1}`}
                </h2>

                {/* Post metadata */}
                <div className="flex flex-wrap gap-2 text-sm text-gray-600 mb-3">
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">
                    ID: {post._id}
                  </span>
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded">
                    User: {post.user}
                  </span>
                  {post.mediaIds && post.mediaIds.length > 0 && (
                    <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded">
                      Images: {post.mediaIds.length}
                    </span>
                  )}
                  <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                    Likes: {post.likes ? post.likes.length : 0}
                  </span>
                  <span className="bg-pink-100 text-pink-800 px-2 py-1 rounded">
                    Comments: {post.Comments ? post.Comments.length : 0}
                  </span>
                </div>

                {/* Timestamps */}
                <div className="flex gap-4 text-xs text-gray-500 mb-3">
                  <span>Created: {formatDate(post.createdAt)}</span>
                  <span>Updated: {formatDate(post.updatedAt)}</span>
                </div>
              </div>

              {/* Post Images - Fixed Version */}
              {post.mediaIds && post.mediaIds.length > 0 && (
                <div className="mt-4 mb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {post.mediaIds.map((mediaId, mediaIndex) => {
                      const resolvedUrl = mediaUrls[mediaId];

                      return (
                        <div key={mediaIndex} className="relative">
                          {/* Debug info - shows the resolution status */}
                          <div className="mb-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs">
                            <p>
                              <strong>MediaId:</strong>{" "}
                              <span className="font-mono">{mediaId}</span>
                            </p>
                            <p>
                              <strong>Resolved URL:</strong>
                              {resolvedUrl ? (
                                <span className="font-mono break-all text-green-600">
                                  {resolvedUrl}
                                </span>
                              ) : (
                                <span className="text-red-600">
                                  Not found in media endpoint
                                </span>
                              )}
                            </p>
                            <p className="text-gray-600">
                              Status:{" "}
                              {resolvedUrl ? "✅ Resolved" : "❌ Missing"}
                            </p>
                          </div>

                          {resolvedUrl ? (
                            <img
                              src={resolvedUrl}
                              alt={`Post image ${mediaIndex + 1}`}
                              className="w-full h-48 object-cover rounded-lg shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                              onError={(e) => {
                                console.error(
                                  `Failed to load image:`,
                                  resolvedUrl
                                );
                                console.error(`MediaId was:`, mediaId);
                                e.target.style.display = "none";
                                e.target.nextSibling.style.display = "block";
                              }}
                              onLoad={() => {
                                console.log(
                                  `✅ Successfully loaded:`,
                                  resolvedUrl
                                );
                              }}
                            />
                          ) : (
                            <div className="w-full h-48 bg-gray-200 rounded-lg flex items-center justify-center">
                              <div className="text-center text-gray-500">
                                <svg
                                  className="w-8 h-8 mx-auto mb-2"
                                  fill="currentColor"
                                  viewBox="0 0 20 20"
                                >
                                  <path
                                    fillRule="evenodd"
                                    d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                                <p className="text-xs">
                                  Media URL not resolved
                                </p>
                                <p className="text-xs font-mono break-all">
                                  {mediaId}
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Error fallback - hidden by default, shown when image fails to load */}
                          <div className="hidden w-full h-48 bg-gray-100 rounded-lg flex items-center justify-center">
                            <div className="text-center text-gray-500">
                              <svg
                                className="w-8 h-8 mx-auto mb-2"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z"
                                  clipRule="evenodd"
                                />
                              </svg>
                              <p className="text-xs">Image failed to load</p>
                              <p className="text-xs font-mono break-all">
                                {mediaId}
                              </p>
                              <p className="text-xs text-red-600">
                                URL: {resolvedUrl}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Post content */}
              <div className="text-gray-700">
                <p className="whitespace-pre-wrap text-base leading-relaxed">
                  {post.content || "No content available"}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Posts;

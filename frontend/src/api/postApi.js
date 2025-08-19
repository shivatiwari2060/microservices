import axios from "../api/axiosInstance";
export const postApi = async () => {
  try {
    const response = await axios.get("/posts/all-posts", {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("accessToken")}`, // Include the access token
      },
    });

    if (response.status !== 200) {
      throw new Error("Failed to fetch posts");
    }

    return response.data; // Return the posts data
  } catch (error) {
    console.error("Error in postApi:", error);
    throw error; // Rethrow the error for further handling if needed
  }
};

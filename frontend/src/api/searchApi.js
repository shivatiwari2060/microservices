import axios from "../api/axiosInstance";
export const searchApi = async (query) => {
  try {
    const response = await axios.get(`/search/posts`, {
      params: {
        query,
      },
    });
    return response.data;
  } catch (error) {
    console.error("Error in searchApi:", error);
    throw error; // Rethrow the error for further handling if needed
  }
};

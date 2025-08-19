//  creating a context
import React, { createContext, useState } from "react";
import axios from "../api/axiosInstance";
export const PostContext = createContext();

export const PostProvider = ({ children }) => {
  const login = async (email, password) => {
    try {
      if (!email || !password) {
        throw new Error("Email and password are required");
      }
      const response = await axios.post("/auth/login", {
        email,
        password,
      });
      if (response.status !== 200) {
        throw new Error("Login failed");
      }
      // Assuming the response contains a token or user data
      return response.data; // return it to your app
    } catch (error) {
      console.error("Error in authApi.login:", error);
      throw error; // Rethrow the error for further handling if needed
    }
  };
  const [posts, setPosts] = useState([]);
  return (
    <PostContext.Provider value={{ login }}>{children}</PostContext.Provider>
  );
};

const { log } = require("winston");
const RefreshToken = require("../models/RefreshToken");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const logger = require("../utils/logger");
const { validateRegistration, validateLogin } = require("../utils/validation");

// user registration
const registerUser = async (req, res) => {
  logger.info("Registration endpoint hit ...");
  try {
    // validate the schema
    const { error } = validateRegistration(req.body);

    if (error) {
      logger.warn("Validation error:", error.details[0].message);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    const { email, username, password } = req.body;
    let user = await User.findOne({
      $or: [{ email }, { username }],
    });
    if (user) {
      logger.warn("User already exists:");
      return res.status(400).json({
        success: false,
        message: "User already exists with this email or username",
      });
    }
    user = new User({
      email,
      password,
      username,
    });
    await user.save();
    logger.info("User registered successfully:", user._id);
    const { accessToken, refreshToken } = await generateToken(user);
    res.status(201).json({
      success: true,
      message: "User registered successfully!",
      accessToken,
      refreshToken,
    });
  } catch (error) {
    logger.error("Error during user registration:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// user login

const loginUser = async (req, res) => {
  logger.info("Login endpoint hit ...");
  try {
    const { error } = validateLogin(req.body);
    if (error) {
      logger.warn("Validation error:", error.details[0].message);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      logger.warn("User not found with this email:", email);
      return res.status(404).json({
        success: false,
        message: "User not found with this email",
      });
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      logger.warn("Invalid password for user:", email);
      return res.status(401).json({
        success: false,
        message: "Invalid password",
      });
    }
    const { accessToken, refreshToken } = await generateToken(user);

    res.status(200).json({
      success: true,
      userId: user._id,
      message: "User logged in successfully!",
      accessToken,
      refreshToken,
    });
  } catch (error) {
    logger.error("Error during user login:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// refresh token
const refreshTokenUser = async (req, res) => {
  logger.info("Refresh token endpoint hit ...");
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      logger.warn("Refresh token is required");
      return res.status(400).json({
        success: false,
        message: "Refresh token is required",
      });
    }

    const storedToken = await RefreshToken.findOne({ token: refreshToken });
    if (!storedToken || storedToken.expiresAt < Date.now()) {
      logger.warn("Invalid  or expired refresh token");
      return res.status(401).json({
        success: false,
        message: "Invalid or expired  refresh token",
      });
    }

    const user = await User.findById(storedToken.user);

    if (!user) {
      logger.warn("User not found for the provided refresh token");
      return res.status(404).json({
        success: false,
        message: "User not found for the provided refresh token",
      });
    }
    const { accessToken: newAccessToken, refreshToken: newRefreshToken } =
      generateToken(user);

    // delete the the old refresh token
    await RefreshToken.deleteOne({ _id: storedToken._id });
    res.json({
      success: true,
      message: "Token refreshed successfully",
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    logger.error("Error during token refresh:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// logout
const logoutUser = async (req, res) => {
  logger.info("logout endpoint hit ...");
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      logger.warn("Refresh token is required for logout");
      return res.status(400).json({
        success: false,
        message: "Refresh token is required for token",
      });
    }

    // delete the refresh token from the database
    const result = await RefreshToken.deleteOne({ token: refreshToken });
    if (result.deletedCount === 0) {
      logger.warn("Refresh token not found for logout");
      return res.status(404).json({
        success: false,
        message: "Refresh token not found",
      });
    }
    logger.info("Refresh token deleted successfully for logout");
    res.status(200).json({
      success: true,
      message: "User logged out successfully",
    });
  } catch (error) {
    logger.error("Error during user logout:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
module.exports = { registerUser, loginUser, refreshTokenUser, logoutUser };

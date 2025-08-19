import React from "react";
import { useAuth } from "../context/AuthContext";
import LoginForm from "../pages/Login";

const ProtectedRoutes = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (!isAuthenticated) return <LoginForm />;

  return children;
};

export default ProtectedRoutes;

import React, { useState } from "react";
import { Routes, Route } from "react-router-dom"; // No BrowserRouter here
import ProtectedRoutes from "./components/ProtectedRoutes";
import Posts from "./pages/Posts";

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  return (
    <div className="max-w-7xl mx-auto py-5 flex justify-center">
      <Routes>
        <Route
          path="/"
          element={
            <ProtectedRoutes>
              <Posts />
            </ProtectedRoutes>
          }
        />
      </Routes>
    </div>
  );
};

export default App;

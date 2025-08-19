import React, { useState } from "react";
import { searchApi } from "../api/searchApi";

const Search = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  const handleSearch = async () => {
    try {
      if (!query.trim()) {
        console.error("Search query cannot be empty");
        return;
      }
      const response = await searchApi(query);
      if (response && response.data) {
        setResults(response.data);
      } else {
        console.error("No results found");
      }
    } catch (error) {
      console.error("Error in handleSearch:", error.message);
    }
  };

  return (
    <div>
      <input
        type="text"
        placeholder="Search posts..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <button onClick={handleSearch}>Search</button>

      <ul>
        {results.map((post) => (
          <li key={post._id}>{post.content}</li>
        ))}
      </ul>
    </div>
  );
};
export default Search;

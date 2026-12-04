import { useState, useEffect, useRef } from "react";
import { useDebounce } from "../hooks/useDebounce";

const SearchBar = ({ initialValue = "", onSearch }) => {
  const [text, setText] = useState(initialValue);
  const debounced = useDebounce(text, 400);
  const lastSent = useRef(initialValue.trim()); // từ khóa đã báo gần nhất, tránh báo lặp

  useEffect(() => {
    const term = debounced.trim();
    if (term !== lastSent.current) {
      lastSent.current = term;
      onSearch(term);
    }
  }, [debounced, onSearch]);

  return (
    <div role="search" className="search-bar">
      <label htmlFor="movie-search" className="sr-only">
        Tìm phim theo tên
      </label>
      <input
        id="movie-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tìm phim theo tên..."
        className="filter-control"
      />
    </div>
  );
};

export default SearchBar;
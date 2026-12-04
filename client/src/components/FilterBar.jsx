import { useEffect, useState } from "react";
import { movieService } from "../services";

const FilterBar = ({ genre = "", date = "", onChange, onClear }) => {
  const [genres, setGenres] = useState([]);

  // Thể loại lấy từ dữ liệu thật (không gõ cứng) để bộ lọc luôn khớp với phim đã nhập
  useEffect(() => {
    const controller = new AbortController();
    movieService
      .getGenres({ signal: controller.signal })
      .then(setGenres)
      .catch(() => {});
    return () => controller.abort();
  }, []);

  // Giữ lại thể loại đang chọn (ví dụ từ URL) dù chưa tải xong danh sách
  const options = genre && !genres.includes(genre) ? [genre, ...genres] : genres;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col">
        <label htmlFor="filter-genre" className="lbl">
          Thể loại
        </label>
        <select id="filter-genre" value={genre} onChange={(e) => onChange({ genre: e.target.value })} className="field">
          <option value="">Mọi thể loại</option>
          {options.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col">
        <label htmlFor="filter-date" className="lbl">
          Ngày chiếu
        </label>
        <input id="filter-date" type="date" value={date} onChange={(e) => onChange({ date: e.target.value })} className="field" />
      </div>
      <button type="button" onClick={onClear} className="btn g">
        Xóa bộ lọc
      </button>
    </div>
  );
};

export default FilterBar;
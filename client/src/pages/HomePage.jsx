import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import HeroCarousel from "../components/HeroCarousel";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { movieService } from "../services";
import MovieGrid from "../components/MovieGrid";
import Pagination from "../components/Pagination";
import SearchBar from "../components/SearchBar";
import FilterBar from "../components/FilterBar";
import AsyncContent from "../components/AsyncContent";
import EmptyState from "../components/EmptyState";

const SECTIONS = [
  { status: "nowShowing", title: "Phim đang chiếu", emptyTitle: "Chưa có phim đang chiếu" },
  { status: "comingSoon", title: "Phim sắp chiếu", emptyTitle: "Chưa có phim sắp chiếu" },
];
const PREVIEW_COUNT = 8;
const PAGE_SIZE = 12;
const FETCH_LIMIT = 100;

const MovieSection = ({ status, title, emptyTitle, search, genre, date, hasFilter, onClear }) => {
  const [showAll, setShowAll] = useState(false);
  const filterKey = `${status}|${search}|${genre}|${date}|${showAll}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });

  const { data, loading, error, refetch } = useFetch(
    (config) => movieService.getMovies({ status, search, genre, date, page: 1, limit: FETCH_LIMIT }, config),
    [status, search, genre, date]
  );

  const page = pageState.key === filterKey ? pageState.page : 1;
  const movies = data?.movies ?? [];
  const totalPages = Math.max(1, Math.ceil(movies.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const visible = showAll
    ? movies.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
    : movies.slice(0, PREVIEW_COUNT);

  const handleToggleAll = () => {
    const nextOpen = !showAll;
    const nextKey = `${status}|${search}|${genre}|${date}|${nextOpen}`;
    setShowAll(nextOpen);
    setPageState({ key: nextKey, page: 1 });
  };

  const handlePageChange = (nextPage) => {
    setPageState({ key: filterKey, page: nextPage });
    document.getElementById("movie-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="movie-section">
      <div className="section-head">
        <div className="section-title"><h2>{title}</h2></div>
        {movies.length > PREVIEW_COUNT && (
          <button
            type="button"
            className="link-button section-head__more"
            aria-expanded={showAll}
            onClick={handleToggleAll}
          >
            {showAll ? "Thu gọn" : "Xem tất cả"} <ArrowRight className="icon" size={16} />
          </button>
        )}
      </div>

      <AsyncContent
        loading={loading}
        error={error}
        onRetry={refetch}
        isEmpty={movies.length === 0}
        empty={
          hasFilter ? (
            <EmptyState title="Không tìm thấy phim phù hợp" description="Hãy thử từ khóa hoặc bộ lọc khác.">
              <button type="button" onClick={onClear} className="btn">Xóa bộ lọc</button>
            </EmptyState>
          ) : (
            <EmptyState title={emptyTitle} description="Phim sẽ xuất hiện ở đây khi rạp cập nhật lịch chiếu." />
          )
        }
      >
        <MovieGrid movies={visible} />
        {showAll && (
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        )}
      </AsyncContent>
    </div>
  );
};

const HomeContent = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [resetKey, setResetKey] = useState(0); // đổi để dựng lại ô tìm kiếm khi bấm "Xóa bộ lọc"

  const search = searchParams.get("search") ?? "";
  const genre = searchParams.get("genre") ?? "";
  const date = searchParams.get("date") ?? "";
  const hasFilter = Boolean(search || genre || date);

  const updateParams = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams({});
    setResetKey((key) => key + 1);
  };

  return (
    <>
      <HeroCarousel />

      <section id="movie-list" className="page-container section-block">
        <div className="mb-6 flex flex-wrap items-end gap-3">
          <SearchBar key={resetKey} initialValue={search} onSearch={(term) => updateParams({ search: term })} />
          <div className="ml-auto">
            <FilterBar genre={genre} date={date} onChange={(changes) => updateParams(changes)} onClear={clearFilters} />
          </div>
        </div>

        {SECTIONS.map((section) => (
          <MovieSection
            key={section.status}
            {...section}
            search={search}
            genre={genre}
            date={date}
            hasFilter={hasFilter}
            onClear={clearFilters}
          />
        ))}
      </section>
    </>
  );
};

// Admin vào trang chủ thì chuyển sang khu quản trị
const HomePage = () => {
  const { user } = useAuth();
  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  return <HomeContent />;
};

export default HomePage;
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import ConfirmDialog from "../../components/ConfirmDialog";
import EmptyState from "../../components/EmptyState";
import FormInput from "../../components/FormInput";
import Spinner from "../../components/Spinner";
import { useToast } from "../../hooks/useToast";
import { movieService } from "../../services/movieService";
import { ChevronLeft, ChevronRight } from "lucide-react";

const MovieListPage = () => {
  const [movies, setMovies] = useState([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [query]);

  const requestMovies = useCallback(
    () => movieService.getMovies({ search: debouncedQuery, page, limit: 10 }),
    [debouncedQuery, page],
  );

  const applyMovies = useCallback((result) => {
    setMovies(result.movies || []);
    setPages(result.totalPages || result.pagination?.pages || 1);
    setError("");
  }, []);

  const loadMovies = useCallback(async () => {
    try {
      applyMovies(await requestMovies());
    } catch (requestError) {
      setError(requestError.message || "Không tải được danh sách phim");
    } finally {
      setLoading(false);
    }
  }, [applyMovies, requestMovies]);

  useEffect(() => {
    let active = true;
    requestMovies()
      .then((result) => { if (active) applyMovies(result); })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Không tải được danh sách phim");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applyMovies, requestMovies]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await movieService.deleteMovie(deleteTarget._id);
      showToast(result.message || "Đã ngừng hoạt động phim");
      setDeleteTarget(null);
      setLoading(true);
      await loadMovies();
    } catch (requestError) {
      showToast(requestError.message || "Không thể xóa phim", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">DANH MỤC</span><h1>Quản lý phim</h1></div>
        <Link className="button button--primary" to="/admin/movies/new">＋ Thêm phim</Link>
      </div>
      <div className="toolbar">
        <FormInput id="movie-search" label="Tìm phim" placeholder="Nhập tên phim..." value={query} onChange={(event) => { setError(""); setLoading(true); setQuery(event.target.value); }} />
        <Button variant="outline" onClick={() => { setError(""); setLoading(true); loadMovies(); }}>Làm mới</Button>
      </div>
      {loading && <Spinner label="Đang tải danh sách phim..." />}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {!loading && !error && !movies.length && <EmptyState title="Không tìm thấy phim" description="Thử thay đổi từ khóa tìm kiếm hoặc thêm phim mới." />}
      {!loading && movies.length > 0 && (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Phim</th><th>Thể loại</th><th>Thời lượng</th><th>Trạng thái</th><th>Hoạt động</th><th className="cell-actions">Thao tác</th></tr></thead>
              <tbody>
                {movies.map((movie) => (
                  <tr key={movie._id}>
                    <td><div className="table-title"><div className="table-thumb">{movie.posterUrl ? <img src={movie.posterUrl} alt="" /> : "R"}</div><strong>{movie.title}</strong></div></td>
                    <td>{(movie.genre || []).join(", ") || "—"}</td>
                    <td>{movie.duration} phút</td>
                    <td><span className="status-pill">{movie.status === "nowShowing" ? "Đang chiếu" : movie.status === "ended" ? "Đã kết thúc" : "Sắp chiếu"}</span></td>
                    <td>{movie.isActive ? "Đang mở" : "Đã ẩn"}</td>
                    <td className="cell-actions">
                      <Link className="button button--small button--outline" to={`/admin/movies/${movie._id}/edit`}>Sửa</Link>
                      {movie.isActive && <Button className="button--small" variant="danger" onClick={() => setDeleteTarget(movie)}>Ẩn</Button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <Button variant="outline" disabled={page <= 1} onClick={() => { setLoading(true); setPage((value) => value - 1); }}><ChevronLeft className="icon" size={16} /> Trước</Button>
            <span>Trang {page} / {pages}</span>
            <Button variant="outline" disabled={page >= pages} onClick={() => { setLoading(true); setPage((value) => value + 1); }}>Sau <ChevronRight className="icon" size={16} /></Button>
          </div>
        </>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Ẩn phim khỏi danh sách?"
        confirmLabel="Ẩn phim"
        loading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        <p>Phim <strong>{deleteTarget?.title}</strong> sẽ được ngừng hoạt động. Phim đã có suất chiếu sẽ bị từ chối và máy chủ sẽ báo lý do.</p>
      </ConfirmDialog>
    </section>
  );
};

export default MovieListPage;

import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import Spinner from "../../components/Spinner";
import { useToast } from "../../hooks/useToast";
import { movieService } from "../../services/movieService";
import { ArrowLeft } from "lucide-react";

const initialForm = {
  title: "",
  genre: "",
  description: "",
  duration: "",
  posterUrl: "",
  youtubeId: "",
  releaseDate: "",
  status: "comingSoon",
};

const MovieFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    movieService.getMovieById(id)
      .then(({ movie }) => {
        if (!active) return;
        setForm({
          title: movie.title || "",
          genre: (movie.genre || []).join(", "),
          description: movie.description || "",
          duration: String(movie.duration || ""),
          posterUrl: movie.posterUrl || "",
          youtubeId: movie.youtubeId || "",
          releaseDate: movie.releaseDate ? new Date(movie.releaseDate).toISOString().slice(0, 10) : "",
          status: movie.status || "comingSoon",
        });
      })
      .catch((requestError) => { if (active) setError(requestError.message || "Không tìm thấy phim"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  };

  const validate = () => {
    const errors = {};
    if (!form.title.trim()) errors.title = "Vui lòng nhập tên phim";
    if (!form.genre.split(",").map((item) => item.trim()).filter(Boolean).length) errors.genre = "Nhập ít nhất một thể loại";
    if (!Number.isInteger(Number(form.duration)) || Number(form.duration) < 1) errors.duration = "Thời lượng phải là số nguyên lớn hơn 0";
    if (form.youtubeId && !/^[\w-]{11}$/.test(form.youtubeId)) errors.youtubeId = "YouTube ID phải có 11 ký tự";
    setFieldErrors(errors);
    return !Object.keys(errors).length;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!validate()) return;
    const payload = {
      title: form.title.trim(),
      genres: form.genre.split(",").map((item) => item.trim()).filter(Boolean),
      description: form.description.trim(),
      duration: Number(form.duration),
      posterUrl: form.posterUrl.trim(),
      youtubeId: form.youtubeId.trim(),
      releaseDate: form.releaseDate || undefined,
      status: form.status,
    };
    setSaving(true);
    try {
      const result = id
        ? await movieService.updateMovie(id, payload)
        : await movieService.createMovie(payload);
      showToast(result.message || (id ? "Đã cập nhật phim" : "Đã thêm phim"));
      navigate("/admin/movies", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Không thể lưu phim");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Đang tải thông tin phim..." />;

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">DANH MỤC PHIM</span><h1>{id ? "Chỉnh sửa phim" : "Thêm phim mới"}</h1></div>
        <Link className="button button--ghost" to="/admin/movies"><ArrowLeft className="icon" size={16} /> Danh sách phim</Link>
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <form className="admin-form" onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormInput id="title" label="Tên phim" required value={form.title} error={fieldErrors.title} onChange={update("title")} />
          <FormInput id="genre" label="Thể loại (phân cách bằng dấu phẩy)" placeholder="Hành động, Tâm lý" required value={form.genre} error={fieldErrors.genre} onChange={update("genre")} />
          <FormInput id="duration" label="Thời lượng (phút)" type="number" min="1" required value={form.duration} error={fieldErrors.duration} onChange={update("duration")} />
          <FormInput id="releaseDate" label="Ngày khởi chiếu" type="date" value={form.releaseDate} onChange={update("releaseDate")} />
          <FormInput id="posterUrl" label="Đường dẫn poster" type="url" placeholder="https://..." value={form.posterUrl} onChange={update("posterUrl")} />
          <FormInput id="youtubeId" label="YouTube ID" placeholder="11 ký tự" value={form.youtubeId} error={fieldErrors.youtubeId} onChange={update("youtubeId")} />
          <FormInput id="status" label="Trạng thái" as="select" value={form.status} onChange={update("status")}>
            <option value="nowShowing">Đang chiếu</option>
            <option value="comingSoon">Sắp chiếu</option>
            <option value="ended">Đã kết thúc</option>
          </FormInput>
          <FormInput id="description" label="Mô tả" as="textarea" rows={5} className="form-grid__full" value={form.description} onChange={update("description")} />
        </div>
        <div className="form-actions"><Link className="button button--ghost" to="/admin/movies">Hủy</Link><Button type="submit" loading={saving}>{id ? "Lưu thay đổi" : "Tạo phim"}</Button></div>
      </form>
    </section>
  );
};

export default MovieFormPage;

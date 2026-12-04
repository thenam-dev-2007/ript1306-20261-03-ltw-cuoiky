import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import Spinner from "../../components/Spinner";
import { useToast } from "../../hooks/useToast";
import { roomService } from "../../services/roomService";
import { ArrowLeft } from "lucide-react";

const initialForm = { name: "", rows: "8", seatsPerRow: "10", vipRows: [], isActive: true };

const rowName = (number) => {
  let value = number;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + value % 26) + label;
    value = Math.floor(value / 26);
  }
  return label;
};

const RoomFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const rowCount = Number(form.rows);
  const seatCount = Number(form.seatsPerRow);
  const previewRows = useMemo(() => (
    Number.isInteger(rowCount) && rowCount > 0 && rowCount <= 26 ? rowCount : 0
  ), [rowCount]);
  const previewSeats = Number.isInteger(seatCount) && seatCount > 0 && seatCount <= 30 ? seatCount : 0;

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    roomService.getRoom(id)
      .then(({ room }) => {
        if (!active) return;
        setForm({
          name: room.name || "",
          rows: String(room.rows || ""),
          seatsPerRow: String(room.seatsPerRow || ""),
          vipRows: room.vipRows || [],
          isActive: room.isActive,
        });
      })
      .catch((requestError) => { if (active) setError(requestError.message || "Không tìm thấy phòng"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  };

  const toggleVipRow = (row) => {
    setForm((current) => ({
      ...current,
      vipRows: current.vipRows.includes(row)
        ? current.vipRows.filter((item) => item !== row)
        : [...current.vipRows, row].sort((a, b) => a - b),
    }));
  };

  const validate = () => {
    const errors = {};
    if (!form.name.trim()) errors.name = "Vui lòng nhập tên phòng";
    if (!Number.isInteger(rowCount) || rowCount < 1 || rowCount > 26) errors.rows = "Số hàng phải từ 1 đến 26";
    if (!Number.isInteger(seatCount) || seatCount < 1 || seatCount > 30) errors.seatsPerRow = "Số ghế mỗi hàng phải từ 1 đến 30";
    if (form.vipRows.some((row) => row > rowCount)) errors.vipRows = "Hàng VIP phải nằm trong sơ đồ phòng";
    setFieldErrors(errors);
    return !Object.keys(errors).length;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        rows: rowCount,
        seatsPerRow: seatCount,
        vipRows: form.vipRows,
        isActive: form.isActive,
      };
      const result = id
        ? await roomService.updateRoom(id, payload)
        : await roomService.createRoom(payload);
      showToast(result.message || (id ? "Đã cập nhật phòng" : "Đã thêm phòng"));
      navigate("/admin/rooms", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Không thể lưu phòng");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Đang tải thông tin phòng..." />;

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">CƠ SỞ VẬT CHẤT</span><h1>{id ? "Chỉnh sửa phòng" : "Thêm phòng chiếu"}</h1></div>
        <Link className="button button--ghost" to="/admin/rooms"><ArrowLeft className="icon" size={16} /> Danh sách phòng</Link>
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <div className="room-editor">
        <form className="admin-form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <FormInput id="name" label="Tên phòng" required value={form.name} error={fieldErrors.name} onChange={update("name")} />
            <div className="form-grid__pair">
              <FormInput id="rows" label="Số hàng (1–26)" type="number" min="1" max="26" required value={form.rows} error={fieldErrors.rows} onChange={update("rows")} />
              <FormInput id="seatsPerRow" label="Ghế mỗi hàng (1–30)" type="number" min="1" max="30" required value={form.seatsPerRow} error={fieldErrors.seatsPerRow} onChange={update("seatsPerRow")} />
            </div>
            {id && <label className="switch-field"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><span>Phòng đang hoạt động</span></label>}
          </div>
          <fieldset className="vip-selector">
            <legend>Chọn hàng ghế VIP</legend>
            <p>Chọn hàng muốn thiết lập là khu vực VIP.</p>
            {previewRows > 0
              ? <div className="vip-selector__rows">{Array.from({ length: previewRows }, (_, index) => index + 1).map((row) => (
                <label className={form.vipRows.includes(row) ? "is-selected" : ""} key={row}>
                  <input type="checkbox" checked={form.vipRows.includes(row)} onChange={() => toggleVipRow(row)} />
                  Hàng {rowName(row)}
                </label>
              ))}</div>
              : <p className="inline-hint">Nhập số hàng hợp lệ để chọn hàng VIP.</p>}
            {fieldErrors.vipRows && <span className="form-field__error">{fieldErrors.vipRows}</span>}
          </fieldset>
          <div className="form-actions"><Link className="button button--ghost" to="/admin/rooms">Hủy</Link><Button type="submit" loading={saving}>{id ? "Lưu thay đổi" : "Tạo phòng"}</Button></div>
        </form>
        <section className="seat-preview" aria-label="Xem trước sơ đồ ghế">
          <div className="seat-preview__screen">MÀN HÌNH</div>
          {previewRows > 0 && previewSeats > 0
            ? <div className="seat-preview__grid">{Array.from({ length: previewRows }, (_, rowIndex) => {
              const row = rowIndex + 1;
              return <div className="seat-preview__row" key={row}><span>{rowName(row)}</span>{Array.from({ length: previewSeats }, (_, seatIndex) => <i className={form.vipRows.includes(row) ? "is-vip" : ""} key={`${row}-${seatIndex}`} title={`${rowName(row)}${seatIndex + 1}`} />)}</div>;
            })}</div>
            : <p className="inline-hint">Sơ đồ ghế xuất hiện khi số hàng và số ghế hợp lệ.</p>}
          <div className="seat-preview__legend"><span><i /> Thường</span><span><i className="is-vip" /> VIP</span></div>
        </section>
      </div>
    </section>
  );
};

export default RoomFormPage;

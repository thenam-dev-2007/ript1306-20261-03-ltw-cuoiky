import { useRef, useState } from "react";
import { comboService } from "../services/comboService";
import { Popcorn } from "lucide-react";

const toFieldErrors = (errors) => {
  if (!errors) return {};
  if (Array.isArray(errors)) {
    return errors.reduce((acc, item) => {
      const key = item.field ?? item.path ?? item.key;
      if (key && !acc[key]) acc[key] = item.message;
      return acc;
    }, {});
  }
  if (typeof errors === "object") {
    return Object.fromEntries(Object.entries(errors).map(([key, value]) => [key, Array.isArray(value) ? value[0] : String(value)]));
  }
  return {};
};

const isValidUrl = (value) => {
  if (value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

const validate = ({ name, description, price, imageUrl }) => {
  const errors = {};
  if (!name.trim()) errors.name = "Vui lòng nhập tên combo";
  else if (name.trim().length > 100) errors.name = "Tên combo tối đa 100 ký tự";
  if (description.trim().length > 300) errors.description = "Mô tả tối đa 300 ký tự";
  if (price === "" || Number.isNaN(Number(price))) errors.price = "Vui lòng nhập giá (số)";
  else if (Number(price) < 0) errors.price = "Giá không được âm";
  if (imageUrl.trim() && !isValidUrl(imageUrl.trim())) errors.imageUrl = "Link ảnh phải bắt đầu bằng http(s):// hoặc /";
  return errors;
};

const FieldError = ({ id, message }) =>
  message ? (
    <p id={id} role="alert" style={{ color: "var(--danger)", margin: "4px 0 0", fontSize: 13 }}>
      {message}
    </p>
  ) : null;

const ComboForm = ({ combo = null, error = null, submitting = false, onSubmit, onCancel }) => {
  const isEdit = Boolean(combo);
  const [name, setName] = useState(combo?.name ?? "");
  const [description, setDescription] = useState(combo?.description ?? "");
  const [price, setPrice] = useState(combo ? String(combo.price) : "");
  const [imageUrl, setImageUrl] = useState(combo?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(combo?.isActive ?? true);
  const [clientErrors, setClientErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInput = useRef(null);

  const serverErrors = toFieldErrors(error?.errors);
  const fieldErrors = { ...serverErrors, ...clientErrors };
  const generalError = error && Object.keys(serverErrors).length === 0 ? error.message : "";

  // Chọn ảnh từ máy: kiểm tra loại + dung lượng rồi tải lên ngay, server trả về đường dẫn ảnh
  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // cho phép chọn lại đúng file đó lần sau
    if (!file) return;
    setUploadError("");
    if (!IMAGE_TYPES.includes(file.type)) return setUploadError("Chỉ nhận ảnh JPG, PNG hoặc WebP");
    if (file.size > MAX_IMAGE_SIZE) return setUploadError("Ảnh tối đa 2MB");

    setUploading(true);
    try {
      const data = await comboService.uploadImage(file);
      setImageUrl(data.imageUrl);
      setClientErrors((prev) => ({ ...prev, imageUrl: undefined }));
    } catch (err) {
      setUploadError(err.message || "Không thể tải ảnh lên");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (uploading) return;
    const errors = validate({ name, description, price, imageUrl });
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) return;
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      imageUrl: imageUrl.trim(),
      isActive,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {generalError && (
        <p role="alert" className="alert">
          {generalError}
        </p>
      )}

      <div>
        <label htmlFor="combo-name" className="lbl">Tên combo</label>
        <input id="combo-name" className="field" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(fieldErrors.name)} />
        <FieldError message={fieldErrors.name} />
      </div>

      <div>
        <label htmlFor="combo-desc" className="lbl">Mô tả</label>
        <textarea id="combo-desc" className="field" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={Boolean(fieldErrors.description)} />
        <FieldError message={fieldErrors.description} />
      </div>

      <div>
        <label htmlFor="combo-price" className="lbl">Giá (₫)</label>
        <input id="combo-price" className="field" type="number" min="0" step="1000" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(fieldErrors.price)} />
        <FieldError message={fieldErrors.price} />
      </div>

      <div>
        <span className="lbl">Ảnh combo (hiện ở trang Khuyến mãi)</span>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          {imageUrl ? (
            <img src={imageUrl} alt="Xem trước ảnh combo" width="96" height="64" style={{ objectFit: "cover", borderRadius: 6 }} />
          ) : (
            <div aria-hidden="true" style={{ width: 96, height: 64, display: "grid", placeItems: "center", borderRadius: 6, background: "var(--surface-muted)", color: "var(--text-muted)" }}><Popcorn size={28} strokeWidth={1.5} /></div>
          )}
          <input ref={fileInput} type="file" accept={IMAGE_TYPES.join(",")} onChange={handleFile} hidden />
          <button type="button" className="btn g sm" onClick={() => fileInput.current?.click()} disabled={uploading || submitting}>
            {uploading ? "Đang tải ảnh..." : imageUrl ? "Đổi ảnh" : "Chọn ảnh từ máy"}
          </button>
          {imageUrl && !uploading && (
            <button type="button" className="btn g sm" onClick={() => setImageUrl("")} disabled={submitting}>Xóa ảnh</button>
          )}
        </div>
        <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--text-muted)" }}>JPG, PNG hoặc WebP, tối đa 2MB.</p>
        <FieldError message={uploadError} />
      </div>

      <div>
        <label htmlFor="combo-image" className="lbl">Hoặc dán link ảnh (tùy chọn)</label>
        <input id="combo-image" className="field" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." aria-invalid={Boolean(fieldErrors.imageUrl)} />
        <FieldError message={fieldErrors.imageUrl} />
      </div>

      <div style={{ margin: "12px 0" }}>
        <label htmlFor="combo-active" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <input id="combo-active" type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Đang bán (hiện ở trang chọn ghế và trang Khuyến mãi)
        </label>
      </div>

      <div className="actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} className="btn g" disabled={submitting}>Đóng</button>
        <button type="submit" className="btn" disabled={submitting || uploading}>
          {submitting ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Thêm combo"}
        </button>
      </div>
    </form>
  );
};

export default ComboForm;
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../../components/Button";
import FormInput from "../../components/FormInput";
import Spinner from "../../components/Spinner";
import { useToast } from "../../hooks/useToast";
import { voucherService } from "../../services/voucherService";
import { ArrowLeft } from "lucide-react";

const initialForm = {
  code: "",
  description: "",
  discountType: "percent",
  discountValue: "",
  minOrderAmount: "0",
  maxDiscountAmount: "",
  startDate: "",
  endDate: "",
  usageLimit: "",
  isActive: true,
};

const toLocalInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

const VoucherFormPage = () => {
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
    voucherService.getVouchers()
      .then(({ vouchers = [] }) => {
        const voucher = vouchers.find((item) => item._id === id);
        if (!voucher) throw new Error("Không tìm thấy mã giảm giá");
        if (active) setForm({
          code: voucher.code || "",
          description: voucher.description || "",
          discountType: voucher.discountType,
          discountValue: String(voucher.discountValue),
          minOrderAmount: String(voucher.minOrderAmount || 0),
          maxDiscountAmount: voucher.maxDiscountAmount == null ? "" : String(voucher.maxDiscountAmount),
          startDate: toLocalInput(voucher.startDate),
          endDate: toLocalInput(voucher.endDate),
          usageLimit: String(voucher.usageLimit),
          isActive: voucher.isActive,
        });
      })
      .catch((requestError) => { if (active) setError(requestError.message || "Không tìm thấy mã giảm giá"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  };

  const validate = () => {
    const errors = {};
    const value = Number(form.discountValue);
    const minAmount = Number(form.minOrderAmount);
    const limit = Number(form.usageLimit);
    if (!/^[A-Z0-9_-]{2,40}$/.test(form.code.trim().toUpperCase())) errors.code = "Mã gồm 2–40 ký tự A–Z, số, gạch ngang hoặc gạch dưới";
    if (!Number.isFinite(value) || value <= 0 || (form.discountType === "percent" && value > 100)) errors.discountValue = form.discountType === "percent" ? "Phần trăm phải từ 1 đến 100" : "Số tiền giảm phải lớn hơn 0";
    if (!Number.isFinite(minAmount) || minAmount < 0) errors.minOrderAmount = "Giá trị đơn tối thiểu không hợp lệ";
    if (form.maxDiscountAmount && (!Number.isFinite(Number(form.maxDiscountAmount)) || Number(form.maxDiscountAmount) < 1)) errors.maxDiscountAmount = "Mức giảm tối đa phải từ 1₫ trở lên";
    if (!Number.isInteger(limit) || limit < 1) errors.usageLimit = "Số lượt dùng phải là số nguyên dương";
    if (!form.startDate || !form.endDate || new Date(form.endDate) <= new Date(form.startDate)) {
      errors.endDate = "Chọn đầy đủ ngày giờ; thời điểm kết thúc phải sau thời điểm bắt đầu";
    }
    setFieldErrors(errors);
    return !Object.keys(errors).length;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!validate()) return;
    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      minOrderAmount: Number(form.minOrderAmount),
      maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      usageLimit: Number(form.usageLimit),
      isActive: form.isActive,
    };
    setSaving(true);
    try {
      const result = id
        ? await voucherService.updateVoucher(id, payload)
        : await voucherService.createVoucher(payload);
      showToast(result.message || (id ? "Đã cập nhật mã" : "Đã tạo mã"));
      navigate("/admin/vouchers", { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Không thể lưu mã giảm giá");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="Đang tải mã giảm giá..." />;

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">ƯU ĐÃI ANT Cinema</span><h1>{id ? "Chỉnh sửa mã" : "Tạo mã giảm giá"}</h1></div>
        <Link className="button button--ghost" to="/admin/vouchers"><ArrowLeft className="icon" size={16} /> Danh sách mã</Link>
      </div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      <form className="admin-form" onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormInput id="code" label="Mã giảm giá" required value={form.code} error={fieldErrors.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} />
          <p className="form-grid__full inline-hint">Dùng chữ không dấu, không khoảng trắng; ví dụ: MA-CHO-PHIM-HAI.</p>
          <FormInput id="discountType" label="Loại giảm" as="select" value={form.discountType} onChange={update("discountType")}>
            <option value="percent">Phần trăm</option><option value="fixed">Số tiền cố định</option>
          </FormInput>
          <FormInput id="discountValue" label={form.discountType === "percent" ? "Phần trăm giảm (%)" : "Số tiền giảm (₫)"} type="number" min="1" required value={form.discountValue} error={fieldErrors.discountValue} onChange={update("discountValue")} />
          <FormInput id="minOrderAmount" label="Giá trị đơn tối thiểu (₫)" type="number" min="0" value={form.minOrderAmount} error={fieldErrors.minOrderAmount} onChange={update("minOrderAmount")} />
          {form.discountType === "percent" &&           <FormInput id="maxDiscountAmount" label="Mức giảm tối đa (₫, tùy chọn)" type="number" min="1" value={form.maxDiscountAmount} error={fieldErrors.maxDiscountAmount} onChange={update("maxDiscountAmount")} />}
          <FormInput id="usageLimit" label="Tổng lượt sử dụng" type="number" min="1" required value={form.usageLimit} error={fieldErrors.usageLimit} onChange={update("usageLimit")} />
          <FormInput id="startDate" label="Bắt đầu (ngày và giờ)" type="datetime-local" required value={form.startDate} onChange={update("startDate")} />
          <FormInput id="endDate" label="Kết thúc (ngày và giờ)" type="datetime-local" required value={form.endDate} error={fieldErrors.endDate} onChange={update("endDate")} />
          <FormInput id="description" label="Mô tả" as="textarea" rows={4} className="form-grid__full" value={form.description} onChange={update("description")} />
          {id && <label className="switch-field"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} /><span>Mã đang hoạt động</span></label>}
        </div>
        <div className="form-actions"><Link className="button button--ghost" to="/admin/vouchers">Hủy</Link><Button type="submit" loading={saving}>{id ? "Lưu thay đổi" : "Tạo mã"}</Button></div>
      </form>
    </section>
  );
};

export default VoucherFormPage;

import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { comboService } from "../services";
import AsyncContent from "../components/AsyncContent";
import ComboForm from "../components/ComboForm";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import { useToast } from "../hooks/useToast";

const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const AdminCombosPage = () => {
  const combosQuery = useFetch((config) => comboService.getCombos({ all: "true" }, config), []);
  const { showToast, showError } = useToast();

  const [form, setForm] = useState(null); // null | { combo: null } (thêm) | { combo } (sửa)
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [toHide, setToHide] = useState(null);
  const [hiding, setHiding] = useState(false);

  const combos = combosQuery.data?.combos ?? [];

  const openForm = (combo = null) => {
    setForm({ combo });
    setFormError(null);
  };

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setFormError(null);
    try {
      if (form.combo) await comboService.updateCombo(form.combo._id, payload);
      else await comboService.createCombo(payload);
      showToast(form.combo ? "Đã cập nhật combo" : "Đã thêm combo");
      setForm(null);
      combosQuery.refetch();
    } catch (err) {
      setFormError(err); // 400: err.errors; 409 trùng tên: err.message
    } finally {
      setSubmitting(false);
    }
  };

  const confirmHide = async () => {
    setHiding(true);
    try {
      await comboService.updateCombo(toHide._id, { isActive: false });   // thay cho comboService.hideCombo(...)
      showToast("Đã ẩn combo");
      combosQuery.refetch();
    } catch (err) {
      showError(err);
    } finally {
      setHiding(false);
      setToHide(null);
    }
  };

  const reactivate = async (combo) => {
    try {
      await comboService.updateCombo(combo._id, { isActive: true });
      showToast("Đã bật bán lại combo");
      combosQuery.refetch();
    } catch (err) {
      showError(err);
    }
  };

  const tableContent = (
    <AsyncContent
      loading={combosQuery.loading}
      error={combosQuery.error}
      onRetry={combosQuery.refetch}
      isEmpty={combos.length === 0}
      empty={<EmptyState title="Chưa có combo nào" description="Bấm «Thêm combo» để tạo combo đầu tiên." />}
    >
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th scope="col">Ảnh</th>
              <th scope="col">Tên</th>
              <th scope="col">Mô tả</th>
              <th scope="col">Giá</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {combos.map((combo) => (
              <tr key={combo._id}>
                <td>
                  {combo.imageUrl ? (
                    <img src={combo.imageUrl} alt={`Ảnh ${combo.name}`} width="48" height="48" style={{ objectFit: "cover", borderRadius: 6 }} />
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td>{combo.name}</td>
                <td>{combo.description || <span className="muted">—</span>}</td>
                <td>{money(combo.price)}</td>
                <td>
                  {combo.isActive ? (
                    <span className="status-pill status-pill--confirmed">Đang bán</span>
                  ) : (
                    <span className="muted">Đã ẩn</span>
                  )}
                </td>
                <td>
                  <div className="actions">
                    <button type="button" onClick={() => openForm(combo)} className="btn g sm">Sửa</button>
                    {combo.isActive ? (
                      <button type="button" onClick={() => setToHide(combo)} className="btn danger sm">Ẩn</button>
                    ) : (
                      <button type="button" onClick={() => reactivate(combo)} className="btn sm">Bật lại</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AsyncContent>
  );

  return (
    <section>
      <div className="ln" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Quản lý combo</h2>
        <button type="button" onClick={() => openForm()} className="btn sm">
          + Thêm combo
        </button>
      </div>

      {tableContent}

      {form && (
        <Modal title={form.combo ? "Sửa combo" : "Thêm combo"} onClose={() => setForm(null)}>
          <ComboForm
            combo={form.combo}
            error={formError}
            submitting={submitting}
            onSubmit={handleSubmit}
            onCancel={() => setForm(null)}
          />
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(toHide)}
        title="Ẩn combo"
        confirmLabel="Ẩn combo"
        loading={hiding}
        onConfirm={confirmHide}
        onCancel={() => setToHide(null)}
      >
        Ẩn combo «{toHide?.name}»? Khách sẽ không còn thấy combo này, đơn cũ vẫn giữ nguyên. Bạn có thể bật bán lại bất cứ lúc nào.
      </ConfirmDialog>
    </section>
  );
};

export default AdminCombosPage;
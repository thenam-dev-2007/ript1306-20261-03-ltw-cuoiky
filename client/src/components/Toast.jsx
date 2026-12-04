import { useCallback, useEffect, useMemo, useState } from "react";
import ToastContext from "./ToastContext";

let toastId = 0;

const ToastItem = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 3600);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div className={`toast toast--${toast.type}`} role="status">
      <span>{toast.message}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => onDismiss(toast.id)}>×</button>
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const showToast = useCallback((message, type = "success") => {
    const id = ++toastId;
    setToasts((current) => [...current, { id, message, type }]);
  }, []);
  const showError = useCallback(
  (error, fallback = "Có lỗi xảy ra, vui lòng thử lại") => showToast(error?.message ?? fallback, "error"),
  [showToast]
  );
  const value = useMemo(() => ({ showToast, showError }), [showToast, showError]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  );
};

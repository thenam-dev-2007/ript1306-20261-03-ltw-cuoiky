import { useEffect } from "react";

const Modal = ({ title, onClose, wide = false, children }) => {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown); // cleanup khi đóng hộp thoại
  }, [onClose]);

  return (
    <div className="ov" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`box ${wide ? "wide" : ""}`}>
        {children}
      </div>
    </div>
  );
};

export default Modal;
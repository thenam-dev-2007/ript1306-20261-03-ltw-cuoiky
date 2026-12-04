import { useState, useEffect } from "react";

export const useDebounce = (value, delay = 400) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    // hẹn giờ cập nhật giá trị mỗi lần giá trị đổi sau ms(delay)
    const timer = setTimeout(() => setDebouncedValue(value), delay);

    // nếu value đổi tiếp (người dùng vẫn đang gõ) hoặc component bị gỡ,
    // hủy lần hẹn giờ cũ -> chỉ lần hẹn giờ CUỐI CÙNG mới chạy được.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
};
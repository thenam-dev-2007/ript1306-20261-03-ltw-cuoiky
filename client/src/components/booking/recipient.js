const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(?:0|\+84|84)\d{9}$/;

export const validateRecipient = ({ name, contact }) => {
    const errors = {};
    const n = name.trim();
    const c = contact.trim();
    if (n.length < 2) errors.name = "Vui lòng nhập họ và tên";
    else if (n.length > 100) errors.name = "Họ tên tối đa 100 ký tự";
    if (!c) errors.contact = "Vui lòng nhập số điện thoại hoặc email";
    else if (!EMAIL_RE.test(c) && !PHONE_RE.test(c.replace(/[\s.-]/g, ""))) {
        errors.contact = "Số điện thoại hoặc email không hợp lệ";
    }
    return errors;
};
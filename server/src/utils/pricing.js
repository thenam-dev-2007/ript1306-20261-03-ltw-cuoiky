export const calculateDiscount = (voucher, subtotal) => {
    if (subtotal <= 0) return 0;

    let amount;

    if (voucher.discountType === "percent") {
        // Tính theo %, rồi cắt trần bằng mức giảm tối đa
        amount = Math.round((subtotal * voucher.discountValue) / 100);
        if (voucher.maxDiscountAmount != null) {
            amount = Math.min(amount, voucher.maxDiscountAmount);
        }
    } else {
        amount = voucher.discountValue; // fixed
    }

    // Không giảm quá tổng tiền của đơn
    return Math.max(0, Math.min(amount, subtotal));
};

// Key trả về khớp với field của Booking model (camelCase)
export const calculateTotals = ({ ticketAmount, comboAmount, discountAmount = 0 }) => {
    const subtotal = ticketAmount + comboAmount;
    return {
        comboAmount,
        discountAmount,
        totalAmount: subtotal - discountAmount,
    };
};
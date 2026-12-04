const ErrorState = ({ error, onRetry }) => {
  const notFound = error?.status === 404;
  return (
    <div role="alert" className="center">
      <p className="alert" style={{ display: "inline-block" }}>
        {notFound ? "Không tìm thấy nội dung" : error?.message ?? "Có lỗi xảy ra, vui lòng thử lại"}
      </p>
      {onRetry && !notFound && (
        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={() => onRetry()} className="btn">Thử lại</button>
        </div>
      )}
    </div>
  );
};
export default ErrorState;
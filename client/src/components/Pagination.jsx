const getPages = (page, totalPages) => {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

const Pagination = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Phân trang" className="pg">
      <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        Trước
      </button>
      {getPages(page, totalPages).map((p) => (
        <button key={p} type="button" className={p === page ? "on" : ""} aria-current={p === page ? "page" : undefined} onClick={() => onPageChange(p)}>
          {p}
        </button>
      ))}
      <button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
        Sau
      </button>
    </nav>
  );
};

export default Pagination;
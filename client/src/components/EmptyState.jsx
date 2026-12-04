import { SearchX } from "lucide-react";

const EmptyState = ({
  title = "Không có kết quả",
  message = "Hãy thử thay đổi từ khóa hoặc bộ lọc.",
  description,
  icon = <SearchX className="h-12 w-12 text-gray-400" aria-hidden="true" />,
  children,
}) => (
  <div className="empty">
    <span className="icon" aria-hidden="true">
      {icon}
    </span>
    <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">{title}</h3>
    {(description ?? message) && <p className="max-w-sm text-sm text-gray-500 dark:text-gray-400">{description ?? message}</p>}
    {children && <div className="mt-3">{children}</div>}
  </div>
);

export default EmptyState;
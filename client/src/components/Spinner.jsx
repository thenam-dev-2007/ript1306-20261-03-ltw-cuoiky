const SIZES = {
  sm: "h-5 w-5 border-2",
  md: "h-8 w-8 border-[3px]",
  lg: "h-12 w-12 border-4",
};

const Spinner = ({ size = "md", label = "Đang tải...", className = "" }) => (

  <div
    role="status"
    aria-live="polite"
    className={`flex flex-col items-center justify-center gap-3 py-8 ${className}`}
  >
    {/* Vòng tròn viền đỏ, một cạnh trong suốt, quay bằng animate-spin của Tailwind. */}
    <span
      aria-hidden="true"
      className={`animate-spin rounded-full border-red-500 border-t-transparent ${SIZES[size] ?? SIZES.md}`}
    />
    <span className="text-sm text-gray-500 dark:text-gray-400">{label}</span>
  </div>
);

export default Spinner;
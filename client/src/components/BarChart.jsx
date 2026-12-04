import { useId, useMemo } from "react";

const W = 480;
const H = 260;
const M = { top: 22, right: 12, bottom: 38, left: 56 };
const INNER_W = W - M.left - M.right;
const INNER_H = H - M.top - M.bottom;
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

const niceMax = (max) => {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const ratio = max / power;
  return (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * power;
};
const truncate = (text, length = 9) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

const BarChart = ({ data = [], formatValue = String, ariaLabel = "Biểu đồ cột" }) => {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const chart = useMemo(() => {
    const max = niceMax(Math.max(0, ...data.map((item) => item.value)));
    const slot = INNER_W / Math.max(data.length, 1);
    const barWidth = Math.min(46, slot * 0.6);
    const base = M.top + INNER_H;
    const bars = data.map((item, i) => {
      const height = (item.value / max) * INNER_H;
      return { ...item, x: M.left + slot * i + (slot - barWidth) / 2, y: base - height, width: barWidth, height };
    });
    const ticks = [0, 1, 2, 3, 4].map((i) => ({ value: (max * i) / 4, y: base - (i / 4) * INNER_H }));
    return { bars, ticks };
  }, [data]);

  if (data.length === 0 || data.every((item) => item.value === 0)) {
    return <div className="chart-empty">Chưa có doanh thu theo phim trong khoảng thời gian này.</div>;
  }

  return (
    <div className="chart-scroll">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="bar-top" />
            <stop offset="100%" className="bar-bottom" />
          </linearGradient>
        </defs>

        <g className="chart-grid">
          {chart.ticks.map((tick) => (
            <line key={tick.y} x1={M.left} x2={W - M.right} y1={tick.y} y2={tick.y} />
          ))}
        </g>
        <g className="chart-axis">
          {chart.ticks.map((tick) => (
            <text key={tick.y} x={M.left - 8} y={tick.y + 4} textAnchor="end">
              {compact.format(tick.value)}
            </text>
          ))}
        </g>

        {chart.bars.map((bar) => (
          <g key={bar.label}>
            <title>
              {bar.label}: {formatValue(bar.value)}
            </title>
            <rect x={bar.x} y={bar.y} width={bar.width} height={bar.height} rx="3" fill={`url(#${gradientId})`} />
            <text className="chart-value" x={bar.x + bar.width / 2} y={bar.y - 5} textAnchor="middle">
              {compact.format(bar.value)}
            </text>
            <g className="chart-axis">
              <text x={bar.x + bar.width / 2} y={H - 14} textAnchor="middle">
                {truncate(bar.label)}
              </text>
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
};

export default BarChart;
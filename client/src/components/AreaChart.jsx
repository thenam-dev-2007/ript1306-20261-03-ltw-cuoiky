import { useId, useMemo, useState } from "react";

const W = 640;
const H = 260;
const M = { top: 16, right: 16, bottom: 30, left: 56 };
const INNER_W = W - M.left - M.right;
const INNER_H = H - M.top - M.bottom;
const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });


const niceMax = (max) => {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const ratio = max / power;
  return (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * power;
};

const AreaChart = ({ data = [], formatValue = String, ariaLabel = "Biểu đồ vùng" }) => {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hover, setHover] = useState(null);


  const chart = useMemo(() => {
    const n = data.length;
    const max = niceMax(Math.max(0, ...data.map((item) => item.value)));
    const points = data.map((item, i) => ({
      ...item,
      x: M.left + (n === 1 ? INNER_W / 2 : (i / (n - 1)) * INNER_W),
      y: M.top + INNER_H - (item.value / max) * INNER_H,
    }));

    const line = points.reduce((path, p, i) => {
      if (i === 0) return `M${p.x},${p.y}`;
      const midX = (points[i - 1].x + p.x) / 2;
      return `${path} C${midX},${points[i - 1].y} ${midX},${p.y} ${p.x},${p.y}`;
    }, "");
    const base = M.top + INNER_H;
    const area = points.length ? `${line} L${points.at(-1).x},${base} L${points[0].x},${base} Z` : "";
    const ticks = [0, 1, 2, 3, 4].map((i) => ({ value: (max * i) / 4, y: base - (i / 4) * INNER_H }));
    return { points, line, area, ticks, step: Math.max(1, Math.ceil(n / 7)) };
  }, [data]);

  if (data.length === 0 || data.every((item) => item.value === 0)) {
    return <div className="chart-empty">Chưa có doanh thu trong khoảng thời gian này.</div>;
  }

  const handleMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHover(Math.round(ratio * (chart.points.length - 1)));
  };

  const active = hover === null ? null : chart.points[hover];
  const tipX = active ? Math.min(Math.max(active.x - 70, M.left), W - M.right - 140) : 0;

  return (
    <div className="chart-scroll">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" className="stop-top" />
            <stop offset="100%" className="stop-bottom" />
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
          {chart.points.map((p, i) =>
            i % chart.step === 0 ? (
              <text key={p.label + i} x={p.x} y={H - 8} textAnchor="middle">
                {p.label}
              </text>
            ) : null
          )}
        </g>

        <path d={chart.area} fill={`url(#${gradientId})`} />
        <path d={chart.line} className="chart-line" />

        {active && (
          <g>
            <line className="chart-cursor" x1={active.x} x2={active.x} y1={M.top} y2={M.top + INNER_H} />
            <circle className="chart-dot" cx={active.x} cy={active.y} r="5" />
            <g className="chart-tip" transform={`translate(${tipX},${M.top})`}>
              <rect width="140" height="46" rx="10" />
              <text x="10" y="19">
                {active.label}
              </text>
              <text x="10" y="37" style={{ fontWeight: 700 }}>
                {formatValue(active.value)}
              </text>
            </g>
          </g>
        )}

        {/* Lớp trong suốt bắt sự kiện rê chuột trên vùng vẽ */}
        <rect x={M.left} y={M.top} width={INNER_W} height={INNER_H} fill="transparent" onMouseMove={handleMove} onMouseLeave={() => setHover(null)} />
      </svg>
    </div>
  );
};

export default AreaChart;
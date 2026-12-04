import { TrendingDown, TrendingUp } from "lucide-react";
const StatCard = ({ label, value, delta = null, hint = "so với kỳ trước" }) => {
  const trend = delta === null ? "flat" : delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  const arrow = { up: <TrendingUp className="icon" size={14} />, down: <TrendingDown className="icon" size={14} />, flat: null }[trend];
  const text = delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}%`;

  return (
    <div className="box stat-card">
      <span className="label">{label}</span>
      <div className="value">{value}</div>
      <span className={`stat-delta ${trend}`}>
        {arrow}
        {text}
      </span>
      <span className="muted" style={{ fontSize: 12 }}>
        {hint}
      </span>
    </div>
  );
};

export default StatCard;
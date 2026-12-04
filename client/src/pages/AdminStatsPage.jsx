import { useMemo, useState } from "react";
import "../index.css";
import { useFetch } from "../hooks/useFetch";
import { statsService } from "../services";
import StatCard from "../components/StatCard";
import StatPanel from "../components/StatPanel";
import AreaChart from "../components/AreaChart";
import BarChart from "../components/BarChart";
import EmptyState from "../components/EmptyState";
import AsyncContent from "../components/AsyncContent";

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 366;
const todayVN = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(new Date(`${day}T00:00:00Z`).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / DAY_MS) + 1;

const PRESETS = [
  { value: "7d", label: "7 ngày", range: (t) => ({ from: addDays(t, -6), to: t }) },
  { value: "30d", label: "30 ngày", range: (t) => ({ from: addDays(t, -29), to: t }) },
  { value: "month", label: "Tháng này", range: (t) => ({ from: `${t.slice(0, 7)}-01`, to: t }) },
  {
    value: "lastMonth",
    label: "Tháng trước",
    range: (t) => {
      const to = addDays(`${t.slice(0, 7)}-01`, -1); // ngày cuối tháng trước
      return { from: `${to.slice(0, 7)}-01`, to };
    },
  },
  { value: "year", label: "Năm nay", range: (t) => ({ from: `${t.slice(0, 4)}-01-01`, to: t }) },
  { value: "custom", label: "Tùy chọn" },
];

const money = (amount) => `${Number(amount ?? 0).toLocaleString("vi-VN")}₫`;
const shortDay = (date) => `${date.slice(8)}/${date.slice(5, 7)}`;
const fullDay = (date) => `${date.slice(8)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
const delta = (current, previous) => (previous ? ((current - previous) / previous) * 100 : null);

const groupByMonth = (byDate) => {
  const months = new Map();
  byDate.forEach((day) => {
    const key = day.date.slice(0, 7);
    const month = months.get(key) ?? { key, label: `${key.slice(5)}/${key.slice(0, 4)}`, revenue: 0, ticketCount: 0, bookingCount: 0 };
    month.revenue += day.revenue;
    month.ticketCount += day.ticketCount;
    month.bookingCount += day.bookingCount;
    months.set(key, month);
  });
  return [...months.values()].map((month) => ({ ...month, fullLabel: month.label }));
};

const AdminStatsPage = () => {
  const [preset, setPreset] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [unit, setUnit] = useState(null); // null = tự chọn theo độ dài khoảng

  const rangeOk = Boolean(customFrom && customTo && customFrom <= customTo);
  const tooLong = preset === "custom" && rangeOk && daysBetween(customFrom, customTo) > MAX_DAYS;
  const customValid = preset === "custom" && rangeOk && !tooLong;
  const usedPreset = PRESETS.find((item) => item.value === (preset === "custom" ? "30d" : preset));
  const { from, to } = customValid ? { from: customFrom, to: customTo } : usedPreset.range(todayVN());
  const days = daysBetween(from, to);
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1)); // kỳ trước dài bằng kỳ hiện tại, liền ngay trước đó

  const current = useFetch((config) => statsService.getRevenue({ from, to }, config), [from, to]);
  const previous = useFetch((config) => statsService.getRevenue({ from: prevFrom, to: prevTo }, config), [prevFrom, prevTo]);

  const stats = current.data;
  const effectiveUnit = unit ?? (days > 62 ? "month" : "day");

  // Chuỗi theo ngày hoặc theo tháng, dùng cho biểu đồ và bảng chi tiết.
  const series = useMemo(() => {
    const byDate = stats?.byDate ?? [];
    if (effectiveUnit === "month") return groupByMonth(byDate);
    return byDate.map((day) => ({ ...day, key: day.date, label: shortDay(day.date), fullLabel: fullDay(day.date) }));
  }, [stats, effectiveUnit]);

  const topMovies = useMemo(() => (stats?.byMovie ?? []).slice(0, 7), [stats]);
  const peakDays = useMemo(
    () => [...(stats?.byDate ?? [])].filter((day) => day.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    [stats]
  );
  const detailRows = useMemo(() => [...series].reverse().filter((row) => row.revenue > 0 || row.bookingCount > 0), [series]);

  const content = (
    <AsyncContent
      loading={current.loading}
      error={current.error}
      onRetry={current.refetch}
      isEmpty={!stats}
      empty={<EmptyState title="Chưa có dữ liệu thống kê" description="Hãy thử chọn khoảng thời gian khác." />}
    >
      {() => {
        const total = stats.total;
        const prev = previous.data?.total;
        return (
          <>
            <div className="kpis">
              <StatCard label="Tổng doanh thu" value={money(total.revenue)} delta={prev ? delta(total.revenue, prev.revenue) : null} />
              <StatCard label="Vé bán ra" value={total.ticketCount.toLocaleString("vi-VN")} delta={prev ? delta(total.ticketCount, prev.ticketCount) : null} />
              <StatCard label="Số đơn đặt vé" value={total.bookingCount.toLocaleString("vi-VN")} delta={prev ? delta(total.bookingCount, prev.bookingCount) : null} />
              <StatCard label="Doanh thu trung bình mỗi ngày" value={money(Math.round(total.revenue / days))} delta={prev ? delta(total.revenue, prev.revenue) : null} />
            </div>

            <div className="charts">
              <StatPanel title={`Doanh thu theo ${effectiveUnit === "month" ? "tháng" : "ngày"}`}>
                <AreaChart
                  data={series.map((row) => ({ label: row.label, value: row.revenue }))}
                  formatValue={money}
                  ariaLabel={`Biểu đồ doanh thu theo ${effectiveUnit === "month" ? "tháng" : "ngày"}, từ ${fullDay(from)} đến ${fullDay(to)}`}
                />
              </StatPanel>
              <StatPanel title="Doanh thu theo phim">
                <BarChart
                  data={topMovies.map((movie) => ({ label: movie.title, value: movie.revenue }))}
                  formatValue={money}
                  ariaLabel="Biểu đồ doanh thu theo phim"
                />
              </StatPanel>
            </div>

            <div className="panels">
              <StatPanel title="Top phim">
                {topMovies.length === 0 ? (
                  <p className="muted">Chưa có giao dịch trong khoảng này.</p>
                ) : (
                  <ol className="panel-list">
                    {topMovies.slice(0, 5).map((movie, index) => (
                      <li key={movie.movieId}>
                        <span>
                          <span className="rank">{index + 1}</span>
                          {movie.title}
                        </span>
                        <strong>{money(movie.revenue)}</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </StatPanel>

              <StatPanel title="Ngày cao điểm">
                {peakDays.length === 0 ? (
                  <p className="muted">Chưa có giao dịch trong khoảng này.</p>
                ) : (
                  <ol className="panel-list">
                    {peakDays.map((day, index) => (
                      <li key={day.date}>
                        <span>
                          <span className="rank">{index + 1}</span>
                          {fullDay(day.date)} · {day.ticketCount} vé
                        </span>
                        <strong>{money(day.revenue)}</strong>
                      </li>
                    ))}
                  </ol>
                )}
              </StatPanel>

              <StatPanel title={`Chi tiết theo ${effectiveUnit === "month" ? "tháng" : "ngày"}`}>
                {detailRows.length === 0 ? (
                  <p className="muted">Chưa có giao dịch trong khoảng này.</p>
                ) : (
                  <div className="panel-scroll">
                    <table className="mini-table">
                      <thead>
                        <tr>
                          <th scope="col">{effectiveUnit === "month" ? "Tháng" : "Ngày"}</th>
                          <th scope="col">Đơn</th>
                          <th scope="col">Vé</th>
                          <th scope="col">Doanh thu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailRows.map((row) => (
                          <tr key={row.key}>
                            <td>{row.fullLabel}</td>
                            <td>{row.bookingCount}</td>
                            <td>{row.ticketCount}</td>
                            <td>{money(row.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </StatPanel>
            </div>
          </>
        );
      }}
    </AsyncContent>
  );

  return (
    <section>
      <h2>Thống kê doanh thu</h2>

      <div className="stats-tools">
        <div role="group" aria-label="Khoảng thời gian" className="tabs">
          {PRESETS.map((item) => (
            <button key={item.value} type="button" className={preset === item.value ? "on" : ""} aria-pressed={preset === item.value} onClick={() => setPreset(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Xem theo" className="tabs">
          {[
            { value: "day", label: "Theo ngày" },
            { value: "month", label: "Theo tháng" },
          ].map((item) => (
            <button key={item.value} type="button" className={effectiveUnit === item.value ? "on" : ""} aria-pressed={effectiveUnit === item.value} onClick={() => setUnit(item.value)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {preset === "custom" && (
        <div className="range-fields" style={{ marginBottom: 12 }}>
          <div>
            <label htmlFor="stats-from" className="lbl">
              Từ ngày
            </label>
            <input id="stats-from" type="date" value={customFrom} max={customTo || undefined} onChange={(e) => setCustomFrom(e.target.value)} className="field" />
          </div>
          <div>
            <label htmlFor="stats-to" className="lbl">
              Đến ngày
            </label>
            <input id="stats-to" type="date" value={customTo} min={customFrom || undefined} onChange={(e) => setCustomTo(e.target.value)} className="field" />
          </div>
          {tooLong && (
            <p className="muted" style={{ margin: 0 }}>
              Khoảng thời gian tối đa {MAX_DAYS} ngày, trong lúc đó đang hiển thị 30 ngày gần nhất.
            </p>
          )}
          {!customValid && !tooLong && (
            <p className="muted" style={{ margin: 0 }}>
              Chọn đủ hai ngày (từ ≤ đến), trong lúc đó đang hiển thị 30 ngày gần nhất.
            </p>
          )}
        </div>
      )}

      <p className="muted" style={{ marginTop: 0 }}>
        {fullDay(from)} – {fullDay(to)} ({days} ngày), so sánh với {fullDay(prevFrom)} – {fullDay(prevTo)}. Chỉ tính đơn đã xác nhận.
      </p>

      {content}
    </section>
  );
};

export default AdminStatsPage;
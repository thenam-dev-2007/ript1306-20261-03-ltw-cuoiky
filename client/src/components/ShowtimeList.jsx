import { useMemo } from "react";
import { Link } from "react-router-dom";

const TZ = "Asia/Ho_Chi_Minh";
const dayKey = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: TZ }); // YYYY-MM-DD
const dayLabel = (value) =>
  new Date(value).toLocaleDateString("vi-VN", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const timeLabel = (value) =>
  new Date(value).toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const ShowtimeList = ({ showtimes = [] }) => {
  // useMemo: chỉ nhóm lại khi danh sách suất đổi.
  const groups = useMemo(() => {
    const byDay = new Map();
    showtimes.forEach((showtime) => {
      const key = dayKey(showtime.startTime);
      if (!byDay.has(key)) byDay.set(key, { key, label: dayLabel(showtime.startTime), items: [] });
      byDay.get(key).items.push(showtime);
    });
    return [...byDay.values()];
  }, [showtimes]);

  return (
    <div>
      {groups.map((group) => (
        <section key={group.key} className="box day" aria-labelledby={`day-${group.key}`}>
          <b id={`day-${group.key}`} style={{ textTransform: "capitalize" }}>
            {group.label}
          </b>
          <ul className="chips">
            {group.items.map((showtime) => (
              <li key={showtime._id}>
                <Link
                  to={`/showtimes/${showtime._id}/seats`}
                  className="chip"
                  aria-label={`Chọn suất ${timeLabel(showtime.startTime)} ${group.label}, ${showtime.roomId?.name ?? "phòng chiếu"}`}
                >
                  <b>{timeLabel(showtime.startTime)}</b>
                  <small>{showtime.roomId?.name ?? "Phòng chiếu"} · từ {money(showtime.priceNormal)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default ShowtimeList;
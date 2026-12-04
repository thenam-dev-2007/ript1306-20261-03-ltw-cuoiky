const HUES = [350, 0, 10, 332, 20, 345, 355, 15, 338, 5]; // dải màu đỏ


const hueOf = (key = "") => {
  let h = 0;
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
};

const Poster = ({ movie, showTag = false }) => {
  const { _id, title, genres = [], duration, posterUrl, status } = movie;
  const hue = hueOf(_id ?? title);
  const meta = [genres.join(", "), duration ? `${duration}’` : ""].filter(Boolean).join(" · ");

  return (
    <div
      className="relative flex aspect-[2/3] flex-col justify-end overflow-hidden rounded-[22px] border border-white/10 p-4 shadow-[0_18px_40px_-16px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.18)]"
      style={{ background: `linear-gradient(160deg, hsl(${hue} 75% 32%), hsl(${hue} 60% 10%) 90%)` }}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt={`Poster phim ${title}`}
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {/* bóng chéo + lớp tối dần ở đáy để chữ đọc được trên mọi ảnh */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,.28),transparent_42%)] mix-blend-soft-light" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(transparent_40%,rgba(0,0,0,.78))]" />

      {showTag && status === "nowShowing" && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur">
          HOT
        </span>
      )}

      <span className="relative z-10 text-lg font-extrabold leading-tight tracking-tight text-white">{title}</span>
      {meta && <small className="relative z-10 text-white/80">{meta}</small>}
    </div>
  );
};

export default Poster;
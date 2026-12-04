import { useState } from "react";

const PRICE_IMAGES = [
  { src: "/gia-ve.png", alt: "Bảng giá vé xem phim" },
];

const PriceImage = ({ src, alt }) => {
  const [missing, setMissing] = useState(false);
  if (missing) {
    return (
      <div className="price-placeholder">
        <strong>Chưa có ảnh bảng giá</strong>
        <span>Đặt file ảnh vào <code>client/public{src}</code></span>
      </div>
    );
  }
  return <img className="price-image" src={src} alt={alt} onError={() => setMissing(true)} />;
};

const TicketPricePage = () => (
  <section className="page-container price-page">
    <div className="page-heading page-heading--center">
      <div className="section-title"><h1>Giá vé</h1></div>
      <p className="page-heading__note">Bảng giá vé áp dụng tại ANT Cinema</p>
    </div>
    <div className="price-list">
      {PRICE_IMAGES.map((image) => <PriceImage key={image.src} {...image} />)}
    </div>
  </section>
);

export default TicketPricePage;
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { comboService } from "../services/comboService";
import AsyncContent from "../components/AsyncContent";
import EmptyState from "../components/EmptyState";
import { CameraOffIcon } from "lucide-react";

const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;
const EMPTY = [];

const PromotionsPage = () => {
  const { data, loading, error, refetch } = useFetch((config) => comboService.getCombos({}, config), []);
  const combos = data?.combos ?? EMPTY;

  return (
    <section className="page-container promo-page">
      <div className="page-heading">
        <div className="section-title"><h1>Khuyến mãi</h1></div>
        <p className="page-heading__note">Combo bắp nước ưu đãi, chọn thêm ngay ở bước đặt vé.</p>
      </div>

      <AsyncContent
        loading={loading}
        error={error}
        onRetry={refetch}
        isEmpty={combos.length === 0}
        empty={<EmptyState title="Chưa có khuyến mãi" description="Hiện chưa có combo nào đang áp dụng. Hãy quay lại sau." />}
      >
        <div className="promo-grid">
          {combos.map((combo) => (
            <article className="promo-card" key={combo._id}>
              <div className="promo-card__image">
                {combo.imageUrl
                  ? <img src={combo.imageUrl} alt={combo.name} loading="lazy" />
                  : <span aria-hidden="true"><CameraOffIcon className="h-12 w-12 text-gray-400" /></span>}
              </div>
              <div className="promo-card__body">
                <h2>{combo.name}</h2>
                {combo.description && <p>{combo.description}</p>}
                <strong className="promo-card__price">{money(combo.price)}</strong>
              </div>
            </article>
          ))}
        </div>
      </AsyncContent>

      <div className="promo-cta">
        <Link className="button button--primary" to="/schedule">Đặt vé ngay</Link>
      </div>
    </section>
  );
};

export default PromotionsPage;
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/Button";
import ConfirmDialog from "../../components/ConfirmDialog";
import EmptyState from "../../components/EmptyState";
import Spinner from "../../components/Spinner";
import { useToast } from "../../hooks/useToast";
import { roomService } from "../../services/roomService";
import { Armchair } from "lucide-react";

const RoomListPage = () => {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { showToast } = useToast();

  const requestRooms = useCallback(() => roomService.getRooms({ limit: 100 }), []);

  const applyRooms = useCallback((result) => {
    setRooms(result.rooms || []);
    setError("");
  }, []);

  const loadRooms = useCallback(async () => {
    try {
      applyRooms(await requestRooms());
    } catch (requestError) {
      setError(requestError.message || "Không tải được danh sách phòng");
    } finally {
      setLoading(false);
    }
  }, [applyRooms, requestRooms]);

  useEffect(() => {
    let active = true;
    requestRooms()
      .then((result) => { if (active) applyRooms(result); })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Không tải được danh sách phòng");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [applyRooms, requestRooms]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const result = await roomService.deleteRoom(deleteTarget._id);
      showToast(result.message || "Đã ngừng hoạt động phòng");
      setDeleteTarget(null);
      setLoading(true);
      await loadRooms();
    } catch (requestError) {
      showToast(requestError.message || "Không thể ngừng hoạt động phòng", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="admin-page">
      <div className="section-heading">
        <div><span className="eyebrow">CƠ SỞ VẬT CHẤT</span><h1>Phòng chiếu</h1></div>
        <Link className="button button--primary" to="/admin/rooms/new">＋ Thêm phòng</Link>
      </div>
      {loading && <Spinner label="Đang tải phòng chiếu..." />}
      {error && <div className="inline-error" role="alert">{error}</div>}
      {!loading && !error && !rooms.length && <EmptyState title="Chưa có phòng chiếu" description="Thêm phòng để bắt đầu thiết lập rạp." />}
      {!loading && rooms.length > 0 && (
        <div className="room-grid">
          {rooms.map((room) => (
            <article className={`room-card${room.isActive ? "" : " room-card--inactive"}`} key={room._id}>
              <div className="room-card__top">
                <span className="room-card__icon" aria-hidden="true"><Armchair size={24} strokeWidth={1.75} /></span>
                <span className={`status-pill ${room.isActive ? "status-pill--valid" : "status-pill--cancelled"}`}>{room.isActive ? "Đang hoạt động" : "Đang bảo trì"}</span>
              </div>
              <h2>{room.name}</h2>
              <p>{room.rows} hàng · {room.seatsPerRow} ghế / hàng</p>
              <p>VIP: {room.vipRows?.length ? room.vipRows.map((row) => String.fromCharCode(64 + row)).join(", ") : "Chưa thiết lập"}</p>
              <div className="room-card__actions">
                <Link className="button button--outline" to={`/admin/rooms/${room._id}/edit`}>Chỉnh sửa</Link>
                {room.isActive && <Button variant="danger" onClick={() => setDeleteTarget(room)}>Tắt phòng</Button>}
              </div>
            </article>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Tắt phòng chiếu?"
        confirmLabel="Tắt phòng"
        loading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
      >
        <p>Phòng <strong>{deleteTarget?.name}</strong> sẽ được ngừng hoạt động. Phòng có suất chiếu sẽ bị từ chối thao tác bởi máy chủ.</p>
      </ConfirmDialog>
    </section>
  );
};

export default RoomListPage;

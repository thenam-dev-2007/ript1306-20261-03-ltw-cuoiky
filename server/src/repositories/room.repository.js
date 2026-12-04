import Room from "../models/room.model.js";

const findActiveById = async (roomId, session) => {
  return Room.findOne({ _id: roomId, isActive: true }).session(session);
};

const touch = async (roomId, session) => {
  return Room.updateOne(
    { _id: roomId },
    { $set: { updatedAt: new Date() } },
    { session }
  );
};

const RoomRepository = {
  findActiveById,
  touch,
};

export default RoomRepository;
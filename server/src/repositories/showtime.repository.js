import Showtime from "../models/showtime.model.js";

const findScheduled = async (filter) => {
  return Showtime.find(filter)
    .populate("movieId", "title posterUrl duration genre")
    .populate("roomId", "name rows seatsPerRow vipRows")
    .sort({ startTime: 1 });
};

const findByIdWithDetails = async (showtimeId) => {
  return Showtime.findById(showtimeId)
    .populate("movieId", "title posterUrl duration genre")
    .populate("roomId", "name rows seatsPerRow vipRows");
};

const findOpenById = (showtimeId, session) =>
  Showtime.findOne({
    _id: showtimeId,
    status: "scheduled",
    startTime: { $gt: new Date() },
  })
    .select("_id")
    .session(session);

const findById = async (showtimeId, session) => {
  return Showtime.findById(showtimeId).session(session);
};

const findOverlapping = async ({ roomId, startTime, endTime, session }) => {
  return Showtime.findOne({
    roomId,
    status: "scheduled",
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  })
    .populate("movieId", "title")
    .session(session);
};

const create = async (data, session) => {
  const [created] = await Showtime.create([data], { session });
  return created;
};

const updateScheduledById = async ({ showtimeId, updates, session }) => {
  return Showtime.findOneAndUpdate(
    { _id: showtimeId, status: "scheduled", startTime: { $gt: new Date() } },
    updates,
    { new: true, runValidators: true, session }
  );
};

const cancelScheduledById = async (showtimeId, session) => {
  return Showtime.findOneAndUpdate(
    { _id: showtimeId, status: "scheduled" },
    { $set: { status: "cancelled" } },
    { new: true, session }
  );
};

const ShowtimeRepository = {
  findScheduled,
  findByIdWithDetails,
  findOpenById,
  findById,
  findOverlapping,
  create,
  updateScheduledById,
  cancelScheduledById,
};

export default ShowtimeRepository;
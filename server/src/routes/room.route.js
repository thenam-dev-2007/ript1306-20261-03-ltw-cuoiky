import { Router } from "express";
import { createRoom, deleteRoom, getRoom, listRooms, updateRoom } from "../controllers/room.controller.js";
import { requireRole, verifyToken } from "../middlewares/auth.js";

const router = Router();

router.get("/", verifyToken, requireRole("admin"), listRooms);
router.get("/:id", verifyToken, requireRole("admin"), getRoom);
router.post("/", verifyToken, requireRole("admin"), createRoom);
router.put("/:id", verifyToken, requireRole("admin"), updateRoom);
router.delete("/:id", verifyToken, requireRole("admin"), deleteRoom);

export default router;

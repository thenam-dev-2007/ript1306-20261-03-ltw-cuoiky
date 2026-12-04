import { Router } from "express";
import { createCombo, deleteCombo, listCombos, updateCombo } from "../controllers/combo.controller.js";
import { optionalAuth, requireRole, verifyToken } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { idParamsSchema } from "../validators/common.js";
import { createComboSchema, listCombosQuerySchema, updateComboSchema } from "../validators/combo.validator.js";

const router = Router();


router.get("/", optionalAuth, validate(listCombosQuerySchema, "query"), listCombos);
router.post("/", verifyToken, requireRole("admin"), validate(createComboSchema), createCombo);
router.put("/:id", verifyToken, requireRole("admin"), validate(idParamsSchema, "params"), validate(updateComboSchema), updateCombo);
router.delete("/:id", verifyToken, requireRole("admin"), validate(idParamsSchema, "params"), deleteCombo);

export default router;
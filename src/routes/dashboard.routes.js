import { Router } from "express";
import authenticate from "../middleware/auth.middleware.js";
import { getDashboardSummary } from "../controllers/dashboard.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { dashboardSummaryValidator } from "../validators/dashboard.validator.js";

const router = Router();

router.use(authenticate);
router.get("/summary", getDashboardSummary);

export default router;

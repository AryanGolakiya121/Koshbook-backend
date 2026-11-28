import { Router } from "express";
import authenticate from "../middleware/auth.middleware.js";

import { getAdminProfile, adminLogut } from "../controllers/account.controller.js";

const router = Router();

// All account routed required authentication
router.use(authenticate);

router.get("/profile", getAdminProfile);
router.post("/logout", adminLogut);

export default router;
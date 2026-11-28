import { Router } from "express";
import { loginAdmin } from "../controllers/auth.controller.js";
import authenticate from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { adminLoginValidator } from "../validators/auth.validator.js";

const router = Router();


router.post("/login", validate(adminLoginValidator), loginAdmin);

export default router;
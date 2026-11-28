import { Router } from "express";
import authenticate from "../middleware/auth.middleware.js";
import { addTransaction, deleteTransaction, getAllTransaction, getTransactionDetailById, lockTransaction, unlockTransaction, updateTransaction, updateTransactionMatch } from "../controllers/transaction.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import { addTransactionValidator, updateTransactionValidator } from "../validators/transaction.validator.js";


const router = Router();

// Only authenticated admins can access transaction APIs
router.use(authenticate);

router.post("/add", validate(addTransactionValidator), addTransaction);
router.patch("/update", validate(updateTransactionValidator), updateTransaction);
router.post("/list", getAllTransaction);
router.get("/detail/:transactionId", getTransactionDetailById);
router.delete("/delete/:transactionId", deleteTransaction);

router.patch("/lock", lockTransaction);
router.post("/unlock", unlockTransaction);

router.patch("/match", updateTransactionMatch);

export default router;
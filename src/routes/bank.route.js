import { Router } from "express";
import authenticate from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { addTransactionValidator, updateTransactionValidator } from "../validators/transaction.validator.js";
import { addBankValidator, changeBankStatusValidator, updateBankValidator } from "../validators/bank.validator.js";
import { addBank, changeBankStatus, getAllBankList, getBankSummary, updateBank } from "../controllers/bank.controller.js";


const router = Router();

// Only authenticated admins can access APIs
router.use(authenticate);

router.post("/add", validate(addBankValidator), addBank);
router.get("/list", getAllBankList);

router.patch("/update", validate(updateBankValidator), updateBank);
router.patch("/change-status", validate(changeBankStatusValidator), changeBankStatus);

router.get("/summary", getBankSummary);



export default router;
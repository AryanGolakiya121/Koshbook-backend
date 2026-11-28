import { z } from "zod";
import { TransactionType } from "../utils/enum.js";


const amountSchema = z.string()
    .regex(
        /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/,
        "Amount must be positive with up to 2 decimal places"
    )
    .refine((value) => !/^0(?:\.0{1,2})?$/.test(value), "Amount must be greater than zero")


const objectIdSchema = z.string().regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid MongoDB ObjectId"
);

// Transaction type validation
const transactionTypeSchema = z.enum(
    Object.values(TransactionType)
);

export const addTransactionValidator = z.strictObject({
    date: z.iso.date(),
    amount: amountSchema,
    type: transactionTypeSchema,
    party: z.string().trim().min(1).max(150),
    firm: z.string().trim().max(150).default(""),
    bankId: objectIdSchema,
    isMatched: z.boolean().default(false),
    description: z.string().trim().min(10).max(400).optional()
})

export const updateTransactionValidator = z.strictObject({
    transactionId: objectIdSchema,
    date: z.iso.date().optional(),
    amount: amountSchema.optional(),
    type: transactionTypeSchema.optional(),
    party: z.string().trim().min(1).max(150).optional(),
    firm: z.string().trim().max(150).optional(),
    bankId: objectIdSchema.optional(),
    isMatched: z.boolean().optional(),
    description: z.string().trim().min(10).max(400).optional()
});
// Filter and pagination validation
export const transactionFilterValidator = z.object({
 page: z.coerce.number().int().min(1).max(1000000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),

    sortBy: z.enum([
        "date",
        "amount",
        "party",
        "firm",
        "bank",
        "createdAt",
    ]).default("createdAt"),

    sortOrder: z.enum(["asc", "desc"]).default("desc"),

    search: z.string().trim().max(100).optional(),
    party: z.string().trim().max(150).optional(),
    firm: z.string().trim().max(150).optional(),
    bank: z.string().trim().max(100).optional(),

    isMatched: z.enum(["true", "false"]).optional(),
    isLocked: z.enum(["true", "false"]).optional(),

    minAmount: amountSchema.optional(),
    maxAmount: amountSchema.optional(),

    fromDate: z.iso.date().optional(),
    toDate: z.iso.date().optional(),
});
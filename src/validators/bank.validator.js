import { z } from "zod";

export const addBankValidator = z.strictObject({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().min(10).max(400).default("").optional()
});

export const updateBankValidator = z.strictObject({
    bankId: z.string(),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().min(10).max(400).optional()
});

export const changeBankStatusValidator = z.strictObject({
    bankId: z.string(),
    isActive: z.boolean(),
});
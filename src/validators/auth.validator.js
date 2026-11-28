import { email, z } from "zod";

export const adminLoginValidator = z.strictObject({
    email: z.email().transform((value) => value.trim().toLowerCase()),
    password: z.string().min(8).max(128)
})
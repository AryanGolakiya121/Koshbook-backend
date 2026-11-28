import { z } from "zod";

export const dashboardSummaryValidator = z.strictObject({
    fromDate: z.iso.date().optional(),
    toDate: z.iso.date().optional(),
    bankId: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid MongoDB ObjectId").optional(),
}).refine(
    ({ fromDate, toDate }) => !fromDate || !toDate || fromDate <= toDate,
    { message: "fromDate must be on or before toDate", path: ["toDate"] }
);

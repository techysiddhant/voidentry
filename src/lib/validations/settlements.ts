import { z } from "zod";

export const createSettlementSchema = z.object({
    participantId: z.string().min(1, "participantId is required"),
    amount: z.number().positive("amount must be positive"),
    method: z.string().max(50).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").refine((v) => {
        const [y, m, d] = v.split("-").map(Number);
        if (m < 1 || m > 12 || d < 1) return false;
        return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
    }, "date must be a valid calendar date"),
    note: z.string().max(500).optional(),
});

export type CreateSettlementInput = z.infer<typeof createSettlementSchema>;

export const settleAllForContactSchema = z.object({
    contactId: z.string().min(1, "contactId is required"),
    method: z.string().optional(),
    cycleId: z.string().min(1).optional(),
});

export type SettleAllForContactInput = z.infer<typeof settleAllForContactSchema>;

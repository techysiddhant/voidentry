import { and, eq, isNull, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { getDb } from "@/db/client";
import { expense, expenseSplitParticipant, settlement } from "@/db/schema";
import { ApiError } from "@/lib/utils/api-error";
import type { CreateSettlementInput, SettleAllForContactInput } from "@/lib/validations/settlements";

type DbType = ReturnType<typeof getDb>;

export async function createSettlement(opts: {
    db: DbType;
    userId: string;
    input: CreateSettlementInput;
}) {
    const { db, userId, input } = opts;

    const [participant] = await db
        .select({
            id: expenseSplitParticipant.id,
            share: expenseSplitParticipant.share,
            expenseUserId: expense.userId,
        })
        .from(expenseSplitParticipant)
        .innerJoin(expense, eq(expenseSplitParticipant.expenseId, expense.id))
        .where(
            and(
                eq(expenseSplitParticipant.id, input.participantId),
                eq(expense.userId, userId),
                isNull(expense.deletedAt),
            ),
        )
        .limit(1);

    if (!participant) {
        throw new ApiError(404, "Participant not found");
    }

    const [sumRow] = await db
        .select({ total: sql<number>`coalesce(sum(${settlement.amount}), 0)` })
        .from(settlement)
        .where(eq(settlement.participantId, input.participantId));

    const alreadyPaid = sumRow?.total ?? 0;
    const amountCents = Math.round(input.amount * 100);
    const outstanding = participant.share - alreadyPaid;

    if (amountCents > outstanding) {
        throw new ApiError(400, "Amount exceeds outstanding balance");
    }

    const id = uuidv7();
    await db.insert(settlement).values({
        id,
        participantId: input.participantId,
        amount: amountCents,
        method: input.method || null,
        date: input.date,
        note: input.note || null,
    });

    return {
        id,
        amount: input.amount,
        method: input.method,
        date: input.date,
        note: input.note,
    };
}

export async function deleteSettlement(opts: {
    db: DbType;
    userId: string;
    settlementId: string;
}) {
    const { db, userId, settlementId } = opts;

    const [row] = await db
        .select({ id: settlement.id })
        .from(settlement)
        .innerJoin(expenseSplitParticipant, eq(settlement.participantId, expenseSplitParticipant.id))
        .innerJoin(expense, eq(expenseSplitParticipant.expenseId, expense.id))
        .where(
            and(
                eq(settlement.id, settlementId),
                eq(expense.userId, userId),
                isNull(expense.deletedAt),
            ),
        )
        .limit(1);

    if (!row) {
        throw new ApiError(404, "Settlement not found");
    }

    await db.delete(settlement).where(eq(settlement.id, settlementId));

    return { id: settlementId };
}

export async function settleAllForContact(opts: {
    db: DbType;
    userId: string;
    input: SettleAllForContactInput;
}) {
    const { db, userId, input } = opts;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const conditions = [
        eq(expenseSplitParticipant.contactId, input.contactId),
        eq(expense.userId, userId),
        isNull(expense.deletedAt),
    ];
    if (input.cycleId !== undefined) {
        conditions.push(eq(expense.cycleId, input.cycleId));
    }

    const participants = await db
        .select({
            participantId: expenseSplitParticipant.id,
            share: expenseSplitParticipant.share,
            settled: sql<number>`coalesce((
                select sum(${settlement.amount}) from ${settlement}
                where ${settlement.participantId} = ${expenseSplitParticipant.id}
            ), 0)`,
        })
        .from(expenseSplitParticipant)
        .innerJoin(expense, eq(expenseSplitParticipant.expenseId, expense.id))
        .where(and(...conditions));

    const inserts = participants
        .filter((p) => p.share - p.settled > 0)
        .map((p) => ({
            id: uuidv7(),
            participantId: p.participantId,
            amount: p.share - p.settled,
            method: input.method || null,
            date: today,
            note: null,
        }));

    if (inserts.length === 0) {
        return { settled: 0 };
    }

    await db.insert(settlement).values(inserts);

    return { settled: inserts.length };
}

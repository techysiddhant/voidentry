"use client";

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Users, X, Check, Trash2, Loader2 } from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { splitBalances, participantStatus } from "@/lib/insights";
import { ChevronDown } from "lucide-react";
import { entriesApi } from "@/lib/api/entries";
import { settlementsApi } from "@/lib/api/settlements";
import { settingsApi } from "@/lib/api/settings";
import { cyclesApi } from "@/lib/api/cycles";
import { QUERY_KEYS } from "@/lib/query-keys";
import type { Expense, PaginatedResponse } from "@/types/expense";

async function fetchAllSplitEntries(): Promise<Expense[]> {
    const all: Expense[] = [];
    let cursor: string | null = null;
    do {
        const page: PaginatedResponse<Expense> = await entriesApi.getEntries({
            splitOnly: true, scope: "all", limit: 50, cursor,
        });
        all.push(...page.items);
        cursor = page.nextCursor;
    } while (cursor);
    return all;
}

export default function SplitsPage() {
    const queryClient = useQueryClient();

    const { data: expenses = [], isLoading: splitsLoading } = useQuery({
        queryKey: QUERY_KEYS.SPLITS,
        queryFn: fetchAllSplitEntries,
    });

    const { data: settingsData } = useQuery({
        queryKey: QUERY_KEYS.SETTINGS,
        queryFn: () => settingsApi.getSettings(),
    });

    const { data: cycles } = useQuery({
        queryKey: QUERY_KEYS.CYCLES,
        queryFn: cyclesApi.getCycles,
    });

    const [filterCycleId, setFilterCycleId] = useState<string>("");

    const settleAllMutation = useMutation({
        mutationFn: settlementsApi.settleAll,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SPLITS });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ENTRIES });
        },
    });

    const contacts = settingsData?.contacts ?? [];

    const filteredExpenses = useMemo(
        () => filterCycleId ? expenses.filter((e) => e.cycleId === filterCycleId) : expenses,
        [expenses, filterCycleId],
    );

    const { perContact, totalOutstanding, totalPaid, totalOwed } = useMemo(
        () => splitBalances(filteredExpenses),
        [filteredExpenses],
    );

    const contactRows = useMemo(
        () =>
            [...perContact.entries()]
                .map(([id, bal]) => ({
                    id,
                    name: contacts.find((c) => c.id === id)?.name ?? "Unknown",
                    ...bal,
                }))
                .sort((a, b) => b.outstanding - a.outstanding || b.owed - a.owed),
        [perContact, contacts],
    );

    const firstOutstanding = contactRows.find((r) => r.outstanding > 0)?.id ?? contactRows[0]?.id ?? null;
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const activeId = selectedId ?? firstOutstanding;
    const active = contactRows.find((r) => r.id === activeId);

    if (splitsLoading) {
        return (
            <div className="px-6 md:px-10 py-8 flex items-center justify-center min-h-[50vh]">
                <Loader2 className="h-6 w-6 animate-spin text-mute" />
            </div>
        );
    }

    return (
        <div className="px-6 md:px-10 py-8 space-y-6">
            <header className="flex flex-wrap items-end justify-between gap-6 border-b-2 border-ink pb-6">
                <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-mute">No 004 — splits</div>
                    <h1 className="mt-1 font-serif text-4xl md:text-5xl leading-[0.95] tracking-tight">
                        Who owes <span className="italic">what.</span>
                    </h1>
                    <div className="mt-2 flex items-center gap-3">
                        <span className="font-mono text-xs text-mute">Settlements apply oldest-first</span>
                        {cycles && cycles.length > 0 && (
                            <div className="relative inline-flex items-center">
                                <select
                                    value={filterCycleId}
                                    onChange={(e) => setFilterCycleId(e.target.value)}
                                    className="brutal-border bg-paper pl-2 pr-7 py-1 font-mono text-[11px] uppercase tracking-widest appearance-none cursor-pointer focus:outline-none"
                                >
                                    <option value="">All cycles</option>
                                    {cycles.map((c) => (
                                        <option key={c.id} value={c.id}>{c.label}</option>
                                    ))}
                                </select>
                                <ChevronDown className="h-3 w-3 text-mute absolute right-1.5 pointer-events-none" />
                            </div>
                        )}
                    </div>
                </div>
                <div className="text-right">
                    <div className="font-mono text-[11px] uppercase tracking-widest text-mute">outstanding</div>
                    <div className="font-mono text-4xl md:text-5xl font-bold tabular-nums text-pink">
                        {formatMoney(totalOutstanding)}
                    </div>
                    <div className="font-mono text-[10px] uppercase tracking-widest text-mute mt-1">
                        {formatMoney(totalPaid)} paid · {formatMoney(totalOwed)} total
                    </div>
                </div>
            </header>

            {contactRows.length === 0 ? (
                <div className="brutal-border bg-paper p-10 text-center">
                    <Users className="h-6 w-6 mx-auto mb-3" />
                    <div className="font-serif text-2xl">All squared up.</div>
                    <div className="font-mono text-xs text-mute mt-2">No splits recorded yet.</div>
                </div>
            ) : (
                <div className="grid gap-6 md:grid-cols-[280px_1fr]">
                    <aside className="brutal-border brutal-shadow-sm bg-paper">
                        <div className="px-4 py-3 border-b-2 border-ink font-mono text-xs uppercase tracking-widest">
                            People
                        </div>
                        <ul>
                            {contactRows.map((r) => {
                                const isActive = r.id === activeId;
                                return (
                                    <li key={r.id}>
                                        <button
                                            onClick={() => setSelectedId(r.id)}
                                            className={[
                                                "w-full text-left px-4 py-3 border-b-2 border-ink/10 flex items-center justify-between gap-3",
                                                isActive ? "bg-ink text-paper" : "hover:bg-secondary",
                                            ].join(" ")}
                                        >
                                            <div className="min-w-0">
                                                <div className="font-mono text-sm truncate">{r.name}</div>
                                                <div className={`font-mono text-[10px] uppercase tracking-widest ${isActive ? "text-paper/70" : "text-mute"}`}>
                                                    {r.outstanding > 0 ? `${formatMoney(r.outstanding)} due` : "settled"}
                                                </div>
                                            </div>
                                            <div className={`font-mono text-sm font-bold tabular-nums ${isActive ? "text-paper" : r.outstanding > 0 ? "text-pink" : "text-teal"}`}>
                                                {r.outstanding > 0 ? formatMoney(r.outstanding) : "✓"}
                                            </div>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </aside>

                    {active ? (
                        <ContactPanel
                            key={active.id}
                            contactId={active.id}
                            contactName={active.name}
                            outstanding={active.outstanding}
                            paid={active.paid}
                            owed={active.owed}
                            expenses={filteredExpenses}
                            paymentMethodTypes={settingsData?.paymentMethodTypes ?? []}
                            onSettleAll={(method) => settleAllMutation.mutate({ contactId: active.id, method, cycleId: filterCycleId || undefined })}
                            settling={settleAllMutation.isPending}
                        />
                    ) : null}
                </div>
            )}
        </div>
    );
}

function ContactPanel({
    contactId,
    contactName,
    outstanding,
    paid,
    owed,
    expenses,
    paymentMethodTypes,
    onSettleAll,
    settling,
}: {
    contactId: string;
    contactName: string;
    outstanding: number;
    paid: number;
    owed: number;
    expenses: Expense[];
    paymentMethodTypes: { code: string; name: string }[];
    onSettleAll: (method?: string) => void;
    settling: boolean;
}) {
    const queryClient = useQueryClient();
    const [openFor, setOpenFor] = useState<string | null>(null);

    const createMutation = useMutation({
        mutationFn: settlementsApi.create,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SPLITS });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ENTRIES });
            setOpenFor(null);
        },
    });

    const removeMutation = useMutation({
        mutationFn: settlementsApi.remove,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SPLITS });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ENTRIES });
        },
    });

    const items = useMemo(
        () =>
            expenses
                .filter((e) => e.split?.participants.some((p) => p.contactId === contactId))
                .map((e) => {
                    const p = e.split!.participants.find((pp) => pp.contactId === contactId)!;
                    const st = participantStatus(p);
                    return { expense: e, participant: p, ...st };
                })
                .sort((a, b) => (a.expense.date > b.expense.date ? -1 : 1)),
        [expenses, contactId],
    );

    const unsettled = items.filter((i) => i.status !== "settled");
    const settled = items.filter((i) => i.status === "settled");

    return (
        <section className="brutal-border brutal-shadow-sm bg-paper">
            <div className="px-5 py-4 border-b-2 border-ink flex flex-wrap items-center justify-between gap-3">
                <div>
                    <div className="font-serif text-2xl leading-tight">{contactName}</div>
                    <div className="font-mono text-[10px] uppercase tracking-widest text-mute mt-0.5">
                        paid {formatMoney(paid)} of {formatMoney(owed)}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div className="font-mono text-2xl font-bold tabular-nums">
                        {outstanding > 0 ? (
                            <span className="text-pink">{formatMoney(outstanding)}</span>
                        ) : (
                            <span className="text-teal">settled</span>
                        )}
                    </div>
                    {outstanding > 0 && (
                        <button
                            onClick={() => onSettleAll()}
                            disabled={settling}
                            className="brutal-border brutal-press bg-teal text-paper px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest disabled:opacity-40"
                        >
                            {settling ? "Settling..." : "Settle all"}
                        </button>
                    )}
                </div>
            </div>

            <div className="p-5 space-y-6">
                <div>
                    <div className="font-mono text-[10px] uppercase tracking-widest text-mute mb-2">
                        Unsettled ({unsettled.length})
                    </div>
                    {unsettled.length === 0 ? (
                        <div className="font-mono text-xs text-mute py-4">Nothing unsettled.</div>
                    ) : (
                        <ul className="space-y-2">
                            {unsettled.map(({ expense, participant, paid: paidAmt, outstanding: outAmt, status }) => (
                                <li key={expense.id} className="brutal-border bg-paper">
                                    <div className="px-3 py-2.5 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="font-mono text-sm truncate">{expense.note}</div>
                                            <div className="font-mono text-[10px] uppercase tracking-widest text-mute">
                                                {expense.date} · share {formatMoney(participant.share)} · paid {formatMoney(paidAmt)}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <StatusPill status={status} />
                                            <div className="font-mono text-sm font-bold tabular-nums text-pink">
                                                {formatMoney(outAmt)}
                                            </div>
                                            <button
                                                onClick={() => setOpenFor(openFor === expense.id ? null : expense.id)}
                                                className="brutal-border brutal-press bg-teal text-paper px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-widest"
                                            >
                                                Settle
                                            </button>
                                        </div>
                                    </div>
                                    {status === "partial" && (participant.settlements ?? []).length > 0 && (
                                        <ul className="border-t border-ink/10 mx-3 divide-y divide-ink/10">
                                            {(participant.settlements ?? []).map((s) => (
                                                <li key={s.id} className="py-1 flex items-center justify-between gap-2 font-mono text-[11px]">
                                                    <span className="text-mute">
                                                        {s.date}{s.method ? ` · ${paymentMethodTypes.find((t) => t.code === s.method)?.name ?? s.method}` : ""}{s.note ? ` · ${s.note}` : ""}
                                                    </span>
                                                    <span className="tabular-nums flex items-center gap-2">
                                                        {formatMoney(s.amount)}
                                                        <button
                                                            onClick={() => removeMutation.mutate(s.id)}
                                                            aria-label="Remove settlement"
                                                            className="h-5 w-5 flex items-center justify-center brutal-border bg-paper hover:bg-pink"
                                                        >
                                                            <Trash2 className="h-2.5 w-2.5" />
                                                        </button>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    {openFor === expense.id && participant.participantId && (
                                        <InlineSettle
                                            outstanding={outAmt}
                                            paymentMethodTypes={paymentMethodTypes}
                                            submitting={createMutation.isPending}
                                            onCancel={() => setOpenFor(null)}
                                            onSubmit={(amount, method, date, note) => {
                                                createMutation.mutate({
                                                    participantId: participant.participantId!,
                                                    amount,
                                                    method: method || undefined,
                                                    date,
                                                    note: note || undefined,
                                                });
                                            }}
                                        />
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {settled.length > 0 && (
                    <details>
                        <summary className="font-mono text-[10px] uppercase tracking-widest text-mute cursor-pointer">
                            Settled ({settled.length})
                        </summary>
                        <ul className="mt-3 space-y-2">
                            {settled.map(({ expense, participant }) => (
                                <li key={expense.id} className="brutal-border bg-secondary px-3 py-2.5">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="font-mono text-sm truncate">{expense.note}</div>
                                            <div className="font-mono text-[10px] uppercase tracking-widest text-mute">
                                                {expense.date} · {formatMoney(participant.share)}
                                            </div>
                                        </div>
                                        <span className="font-mono text-[10px] uppercase tracking-widest text-teal">✓ settled</span>
                                    </div>
                                    {(participant.settlements ?? []).length > 0 && (
                                        <ul className="mt-2 divide-y divide-ink/10">
                                            {(participant.settlements ?? []).map((s) => (
                                                <li key={s.id} className="py-1 flex items-center justify-between gap-2 font-mono text-[11px]">
                                                    <span className="text-mute">
                                                        {s.date}{s.method ? ` · ${paymentMethodTypes.find((t) => t.code === s.method)?.name ?? s.method}` : ""}{s.note ? ` · ${s.note}` : ""}
                                                    </span>
                                                    <span className="tabular-nums flex items-center gap-2">
                                                        {formatMoney(s.amount)}
                                                        <button
                                                            onClick={() => removeMutation.mutate(s.id)}
                                                            aria-label="Remove settlement"
                                                            className="h-5 w-5 flex items-center justify-center brutal-border bg-paper hover:bg-pink"
                                                        >
                                                            <Trash2 className="h-2.5 w-2.5" />
                                                        </button>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </details>
                )}
            </div>
        </section>
    );
}

function StatusPill({ status }: { status: "settled" | "partial" | "unpaid" }) {
    const map = {
        settled: { label: "settled", cls: "bg-teal text-paper" },
        partial: { label: "partial", cls: "bg-yellow" },
        unpaid: { label: "unpaid", cls: "bg-pink text-paper" },
    } as const;
    const m = map[status];
    return (
        <span className={`brutal-border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-widest ${m.cls}`}>
            {m.label}
        </span>
    );
}

function InlineSettle({
    outstanding,
    paymentMethodTypes,
    submitting,
    onCancel,
    onSubmit,
}: {
    outstanding: number;
    paymentMethodTypes: { code: string; name: string }[];
    submitting: boolean;
    onCancel: () => void;
    onSubmit: (amount: number, method: string, date: string, note: string) => void;
}) {
    const [amount, setAmount] = useState(String(outstanding));
    const [method, setMethod] = useState<string>("");
    const [date, setDate] = useState(() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    });
    const [note, setNote] = useState("");

    const amt = Math.min(Math.max(0, parseFloat(amount) || 0), outstanding);

    return (
        <div className="border-t-2 border-dashed border-ink px-3 py-3 space-y-2 bg-secondary">
            <div className="grid grid-cols-2 gap-2">
                <input
                    type="number"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full brutal-border bg-paper px-2 py-1 font-mono text-sm focus:outline-none"
                />
                <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full brutal-border bg-paper px-2 py-1 font-mono text-sm focus:outline-none"
                />
            </div>
            <div className="flex flex-wrap gap-1">
                {paymentMethodTypes.map((t) => (
                    <button
                        key={t.code}
                        onClick={() => setMethod(method === t.code ? "" : t.code)}
                        className={`brutal-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${method === t.code ? "bg-ink text-paper" : "bg-paper"}`}
                    >
                        {t.name}
                    </button>
                ))}
            </div>
            <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="note (optional)"
                className="w-full brutal-border bg-paper px-2 py-1 font-mono text-xs focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
                <button
                    onClick={() => onSubmit(amt, method, date, note)}
                    disabled={amt <= 0 || submitting}
                    className="brutal-border brutal-press bg-teal text-paper px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest inline-flex items-center gap-1 disabled:opacity-40"
                >
                    <Check className="h-3 w-3" /> {submitting ? "Saving..." : "Mark paid"}
                </button>
                <button
                    onClick={onCancel}
                    className="brutal-border brutal-press bg-paper px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest inline-flex items-center gap-1"
                >
                    <X className="h-3 w-3" /> Cancel
                </button>
            </div>
        </div>
    );
}

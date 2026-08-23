"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowUp } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsApi } from "@/lib/api/settings";
import { cyclesApi } from "@/lib/api/cycles";
import { entriesApi } from "@/lib/api/entries";
import { QUERY_KEYS } from "@/lib/query-keys";
import { ExpenseDialog } from "@/components/entries/expense-dialog";
import { UserBubble } from "@/components/chat/user-bubble";
import { AssistantBubble } from "@/components/chat/assistant-bubble";
import type { Msg, PendingDraft, DraftStatus } from "@/types/chat";
import { CycleSwitcher } from "@/components/cycle-switcher";
import type { ExpenseCreateInput } from "@/types/expense";
import toast from "react-hot-toast";

export default function ChatPage() {
    const queryClient = useQueryClient();

    // ── Data: settings, cycles ──────────────────────────────────────────────
    const { data: settings, isLoading: isSettingsLoading } = useQuery({
        queryKey: QUERY_KEYS.SETTINGS,
        queryFn: settingsApi.getSettings,
    });

    const { data: cycles, isLoading: isCyclesLoading } = useQuery({
        queryKey: QUERY_KEYS.CYCLES,
        queryFn: cyclesApi.getCycles,
    });

    const activeCycleId = settings?.preferences?.activeCycleId;
    const activeCycle = useMemo(
        () => cycles?.find((c) => c.id === activeCycleId),
        [cycles, activeCycleId],
    );

    const [selectedCycleId, setSelectedCycleId] = useState<string | undefined>();
    const effectiveCycleId = selectedCycleId ?? activeCycleId;
    const selectedCycle = useMemo(
        () => cycles?.find((c) => c.id === effectiveCycleId),
        [cycles, effectiveCycleId],
    );

    const paymentMethods = useMemo(() => settings?.paymentMethods ?? [], [settings]);
    const categories = useMemo(() => settings?.categories ?? [], [settings]);

    // ── Add expense mutation ────────────────────────────────────────────────
    const addMutation = useMutation({
        mutationFn: entriesApi.addEntry,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ENTRIES] });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SETTINGS });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SPLITS });
        },
        onError: (err: any) => {
            const msg = err.response?.data?.error || "Failed to save entry.";
            toast.error(msg);
        },
    });

    // ── Chat state ──────────────────────────────────────────────────────────
    const [messages, setMessages] = useState<Msg[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editorMsgId, setEditorMsgId] = useState<string | null>(null);
    const [editorDraftIndex, setEditorDraftIndex] = useState<number>(0);
    const [editorInitial, setEditorInitial] = useState<PendingDraft | null>(null);
    const [editorCycleId, setEditorCycleId] = useState<string | undefined>();
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const messagesRef = useRef(messages);

    const confirmingKeys = useRef<Set<string>>(new Set());

    // Set welcome message once cycle is loaded, and when cycle changes
    const welcomeSet = useRef(false);
    const lastCycleId = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (!selectedCycle) return;
        if (!welcomeSet.current) {
            welcomeSet.current = true;
            lastCycleId.current = selectedCycle.id;
            setMessages([
                {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    status: "confirmed",
                    text: `You're logging to ${selectedCycle.label}. Just type what you spent — amount, what for. I'll handle the rest.`,
                },
            ]);
        } else if (lastCycleId.current !== selectedCycle.id) {
            lastCycleId.current = selectedCycle.id;
            setMessages((prev) => [
                ...prev,
                {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    status: "confirmed",
                    text: `Switched to ${selectedCycle.label}. New entries will be logged here.`,
                },
            ]);
        }
    }, [selectedCycle]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    // ── Helper: update a single draft status within a message ───────────────
    const updateDraftStatus = useCallback((msgId: string, draftIdx: number, newStatus: DraftStatus) => {
        setMessages((prev) =>
            prev.map((m) => {
                if (m.id !== msgId || m.role !== "assistant" || !m.draftStatuses) return m;
                const updated = [...m.draftStatuses];
                updated[draftIdx] = newStatus;
                const allResolved = updated.every((s) => s === "confirmed" || s === "discarded");
                return { ...m, draftStatuses: updated, status: allResolved ? "confirmed" as const : m.status };
            }),
        );
    }, []);

    // ── Confirm a single draft by index ─────────────────────────────────────
    const confirmDraft = useCallback(
        async (msgId: string, draftIdx: number) => {
            const key = `${msgId}:${draftIdx}`;
            if (confirmingKeys.current.has(key)) return;

            const msg = messagesRef.current.find(
                (m): m is Extract<Msg, { role: "assistant" }> =>
                    m.id === msgId && m.role === "assistant",
            );
            const draft = msg?.drafts?.[draftIdx];
            if (!draft || msg?.draftStatuses?.[draftIdx] !== "pending") return;

            confirmingKeys.current.add(key);
            try {
                const cycleId = msg.cycleId ?? effectiveCycleId;
                await addMutation.mutateAsync({ ...draft, cycleId } as ExpenseCreateInput);
                updateDraftStatus(msgId, draftIdx, "confirmed");
            } catch {
                // keep as pending on failure
            } finally {
                confirmingKeys.current.delete(key);
            }
        },
        [addMutation, updateDraftStatus, effectiveCycleId],
    );

    // ── Confirm all pending drafts in a message ─────────────────────────────
    const confirmAll = useCallback(
        async (msgId: string) => {
            const msg = messagesRef.current.find(
                (m): m is Extract<Msg, { role: "assistant" }> =>
                    m.id === msgId && m.role === "assistant",
            );
            if (!msg?.drafts || !msg?.draftStatuses) return;

            for (let i = 0; i < msg.drafts.length; i++) {
                if (msg.draftStatuses[i] === "pending") {
                    await confirmDraft(msgId, i);
                }
            }
        },
        [confirmDraft],
    );

    // ── Discard a single draft by index ─────────────────────────────────────
    const discardDraft = useCallback(
        (msgId: string, draftIdx: number) => {
            updateDraftStatus(msgId, draftIdx, "discarded");

            const idx = messages.findIndex((m) => m.id === msgId);
            const isLatest = idx === messages.length - 1;
            const msg = messages[idx];
            if (
                msg?.role === "assistant" &&
                msg.drafts?.length === 1 &&
                isLatest &&
                !input.trim() &&
                idx > 0
            ) {
                const precedingMsg = messages[idx - 1];
                if (precedingMsg?.role === "user") setInput(precedingMsg.text);
            }

            setTimeout(() => inputRef.current?.focus(), 50);
        },
        [messages, input, updateDraftStatus],
    );

    const openEditor = (msgId: string, draft: PendingDraft, draftIdx: number) => {
        const msg = messagesRef.current.find(
            (m): m is Extract<Msg, { role: "assistant" }> => m.id === msgId && m.role === "assistant",
        );
        setEditorMsgId(msgId);
        setEditorDraftIndex(draftIdx);
        setEditorInitial(draft);
        setEditorCycleId(msg?.cycleId ?? effectiveCycleId ?? undefined);
        setEditorOpen(true);
    };

    const onEditorClose = (saved?: boolean) => {
        setEditorOpen(false);
        if (saved && editorMsgId != null) {
            updateDraftStatus(editorMsgId, editorDraftIndex, "confirmed");
        }
        setEditorMsgId(null);
        setEditorInitial(null);
        setEditorCycleId(undefined);
    };

    // ── Build a PendingDraft from an AI parse result ────────────────────────
    const buildDraft = (result: any, fallbackText: string): PendingDraft => {
        const todayStr = new Date().toISOString().slice(0, 10);
        const extractedType: string = result.payment?.type || "upi";
        let matchedMethodId = result.payment?.methodId || undefined;
        if (!matchedMethodId && !result.newPaymentMethod) {
            matchedMethodId = paymentMethods.find((m) => m.type === extractedType)?.id;
        }

        const amount = result.amount || 0;
        let split = result.split || undefined;
        if (split?.participants?.length) {
            const count = split.participants.length;
            split = {
                ...split,
                participants: split.participants.map((p: any) => ({
                    ...p,
                    share: typeof p.share === "number" && !isNaN(p.share) && p.share > 0
                        ? p.share
                        : amount / count,
                })),
            };
        }

        return {
            amount,
            note: result.note || fallbackText,
            categoryCode: result.categoryCode || categories[0]?.code || "misc",
            subCategoryCode: result.subCategoryCode || undefined,
            date: result.date || todayStr,
            payment: {
                type: extractedType,
                methodId: matchedMethodId,
                cardName: result.payment?.cardName || undefined,
            },
            comment: result.comment || undefined,
            split,
            _newPaymentMethod: result.newPaymentMethod || null,
            _newSubCategoryName: result.newSubCategoryName || null,
            _correctedInput: result.correctedInput || null,
        };
    };

    // ── Send message to API ─────────────────────────────────────────────────
    const send = async (raw: string) => {
        const text = raw.trim();
        if (!text || loading) return;
        const userMsg: Msg = { id: crypto.randomUUID(), role: "user", text };
        setMessages((m) => [...m, userMsg]);
        setInput("");
        setLoading(true);

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: text, cycleId: effectiveCycleId }),
            });

            if (!response.ok) {
                throw new Error("Failed to contact parsing server.");
            }

            const data = (await response.json()) as any;
            const results: any[] = data.results ?? [];
            const clarification: string | undefined = data.clarification;

            if (results.length === 0 && clarification) {
                setMessages((m) => [
                    ...m,
                    { id: crypto.randomUUID(), role: "assistant", status: "confirmed", text: clarification },
                ]);
            } else {
                const drafts = results.map((r) => buildDraft(r, text));
                const draftStatuses: DraftStatus[] = drafts.map(() => "pending");
                const summaryText =
                    drafts.length === 1
                        ? "Got it — is this right?"
                        : `Got it — ${drafts.length} entries parsed. Review below.`;

                setMessages((m) => [
                    ...m,
                    {
                        id: crypto.randomUUID(),
                        role: "assistant",
                        status: "pending",
                        text: clarification ? `${summaryText}\n\n${clarification}` : summaryText,
                        drafts,
                        draftStatuses,
                        cycleId: effectiveCycleId ?? undefined,
                        cycleName: selectedCycle?.label,
                    },
                ]);
            }
        } catch (err) {
            console.error(err);
            setMessages((m) => [
                ...m,
                {
                    id: crypto.randomUUID(),
                    role: "assistant",
                    status: "confirmed",
                    text: "Sorry, I ran into an error trying to process that entry. Please try again or log manually.",
                },
            ]);
        } finally {
            setLoading(false);
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const onSubmit = (e: FormEvent) => {
        e.preventDefault();
        send(input);
    };

    // ── Loading state ───────────────────────────────────────────────────────
    if (isSettingsLoading || isCyclesLoading) {
        return (
            <div className="flex flex-col h-[calc(100vh-0px)] md:h-screen items-center justify-center">
                <div className="font-mono text-xs uppercase tracking-widest text-mute">Loading...</div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-[calc(100vh-0px)] md:h-screen">
            <header className="border-b-2 border-ink px-6 md:px-10 py-6">
                <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-mute">No 001 — capture</div>
                <h1 className="mt-1 font-serif text-4xl md:text-5xl leading-[0.95] tracking-tight">
                    What did you <span className="italic">spend?</span>
                </h1>
                {cycles && cycles.length > 0 && effectiveCycleId && (
                    <div className="mt-3">
                        <CycleSwitcher
                            cycles={cycles}
                            selectedCycleId={effectiveCycleId}
                            onSelect={setSelectedCycleId}
                            compact
                        />
                    </div>
                )}
            </header>

            <div className="flex-1 overflow-y-auto px-6 md:px-10 py-8">
                <div className="mx-auto max-w-2xl space-y-6">
                    {messages.map((m) =>
                        m.role === "user" ? (
                            <UserBubble key={m.id} text={m.text} />
                        ) : (
                            <AssistantBubble
                                key={m.id}
                                msg={m}
                                editingDraftIndex={editorOpen && editorMsgId === m.id ? editorDraftIndex : undefined}
                                cycleName={m.cycleName}
                                onConfirmDraft={(idx) => confirmDraft(m.id, idx)}
                                onDiscardDraft={(idx) => discardDraft(m.id, idx)}
                                onEditDraft={(idx) => m.drafts?.[idx] && openEditor(m.id, m.drafts[idx], idx)}
                                onConfirmAll={() => confirmAll(m.id)}
                            />
                        ),
                    )}
                    {loading && (
                        <div className="max-w-[90%] animate-pulse">
                            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute mb-1.5">
                                Voidentry
                            </div>
                            <div className="text-ink/60 text-sm font-mono italic">Thinking...</div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>
            </div>

            <div className="border-t-2 border-ink bg-paper px-4 md:px-10 py-4">
                <div className="mx-auto max-w-2xl">
                    <form onSubmit={onSubmit} className="relative brutal-border brutal-shadow-sm bg-paper">
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={loading}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    send(input);
                                }
                            }}
                            rows={1}
                            placeholder="type what you spent…"
                            className="block w-full resize-none bg-transparent px-4 py-3 pr-14 font-mono text-sm focus:outline-none min-h-[48px] max-h-40 disabled:opacity-50"
                        />
                        <button
                            type="submit"
                            aria-label="Send"
                            disabled={!input.trim() || loading}
                            className="absolute right-2 bottom-2 brutal-border bg-pink h-9 w-9 flex items-center justify-center disabled:opacity-40"
                        >
                            <ArrowUp className="h-4 w-4" />
                        </button>
                    </form>
                </div>
            </div>

            <ExpenseDialog open={editorOpen} onClose={onEditorClose} initial={editorInitial} cycleId={editorCycleId} />
        </div>
    );
}

"use client";

import { Check } from "lucide-react";
import type { Msg } from "@/types/chat";
import { DraftCard } from "./draft-card";

interface AssistantBubbleProps {
    msg: Extract<Msg, { role: "assistant" }>;
    editingDraftIndex?: number;
    cycleName?: string;
    onConfirmDraft: (idx: number) => void;
    onDiscardDraft: (idx: number) => void;
    onEditDraft: (idx: number) => void;
    onConfirmAll: () => void;
}

export function AssistantBubble({
    msg,
    editingDraftIndex,
    cycleName,
    onConfirmDraft,
    onDiscardDraft,
    onEditDraft,
    onConfirmAll,
}: AssistantBubbleProps) {
    const drafts = msg.drafts ?? [];
    const statuses = msg.draftStatuses ?? [];
    const isMulti = drafts.length > 1;
    const hasPending = statuses.some((s) => s === "pending");
    const confirmedCount = statuses.filter((s) => s === "confirmed").length;
    const discardedCount = statuses.filter((s) => s === "discarded").length;
    const allResolved = drafts.length > 0 && !hasPending;

    return (
        <div className="max-w-[90%]">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute mb-1.5">
                Voidentry
            </div>
            <div className="text-ink/85 text-sm leading-relaxed mb-3">
                {msg.text}
            </div>
            {drafts.length > 0 && (
                <div className="space-y-3">
                    {drafts.map((draft, idx) => (
                        <DraftCard
                            key={idx}
                            draft={draft}
                            status={statuses[idx] ?? "pending"}
                            isEditing={editingDraftIndex === idx}
                            disableAutoConfirm={isMulti}
                            cycleName={cycleName}
                            onConfirm={() => onConfirmDraft(idx)}
                            onDiscard={() => onDiscardDraft(idx)}
                            onEdit={() => onEditDraft(idx)}
                        />
                    ))}

                    {isMulti && hasPending && (
                        <button
                            onClick={onConfirmAll}
                            className="brutal-border brutal-press bg-teal text-paper w-full max-w-md py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest inline-flex items-center justify-center gap-2"
                        >
                            <Check className="h-3.5 w-3.5" /> Save All ({statuses.filter((s) => s === "pending").length})
                        </button>
                    )}

                    {isMulti && allResolved && (
                        <div className="font-mono text-[10px] uppercase tracking-widest text-mute text-center py-1">
                            {confirmedCount} saved{discardedCount > 0 ? `, ${discardedCount} discarded` : ""}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

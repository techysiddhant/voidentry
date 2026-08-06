"use client";

import { Check, ChevronDown } from "lucide-react";
import { formatDateRange } from "@/lib/utils";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import type { Cycle } from "@/types/cycle";

interface CycleSwitcherProps {
    cycles: Cycle[];
    selectedCycleId: string;
    onSelect: (cycleId: string) => void;
    compact?: boolean;
}

export function CycleSwitcher({ cycles, selectedCycleId, onSelect, compact }: CycleSwitcherProps) {
    const selected = cycles.find((c) => c.id === selectedCycleId);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex items-center gap-1.5 focus:outline-none group">
                {compact ? (
                    <>
                        <span className="font-mono text-[11px] uppercase tracking-widest text-mute">
                            Logging to
                        </span>
                        <span className="font-serif text-sm font-bold text-ink">
                            {selected?.label ?? "Select cycle"}
                        </span>
                        <ChevronDown className="h-3.5 w-3.5 text-mute shrink-0 transition-transform group-data-[state=open]:rotate-180" />
                    </>
                ) : (
                    <>
                        <span className="font-serif text-4xl md:text-5xl leading-[0.95] tracking-tight text-left">
                            {selected?.label ?? "Select cycle"}
                        </span>
                        <ChevronDown className="h-5 w-5 text-mute shrink-0 transition-transform group-data-[state=open]:rotate-180" />
                    </>
                )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="brutal-border brutal-shadow bg-paper min-w-[240px] p-0 rounded-none">
                <DropdownMenuLabel className="px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-mute border-b border-ink/10">
                    Switch cycle
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup value={selectedCycleId} onValueChange={onSelect}>
                    {cycles.map((cycle) => (
                        <DropdownMenuRadioItem
                            key={cycle.id}
                            value={cycle.id}
                            className="px-3 py-2.5 rounded-none cursor-pointer focus:bg-yellow/30 data-[state=checked]:bg-yellow/20"
                        >
                            <div className="flex items-center justify-between w-full gap-3">
                                <div className="min-w-0">
                                    <div className="font-serif text-sm leading-tight truncate">{cycle.label}</div>
                                    <div className="font-mono text-[10px] text-mute mt-0.5">
                                        {formatDateRange(cycle.start, cycle.end)}
                                    </div>
                                </div>
                                {cycle.id === selectedCycleId && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-teal" />
                                )}
                            </div>
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

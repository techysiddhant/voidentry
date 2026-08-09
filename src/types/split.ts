export interface Contact {
    id: string;
    name: string;
}

export interface Settlement {
    id: string;
    amount: number;
    method?: string;
    date: string;
    note?: string;
}

export interface SplitParticipant {
    participantId?: string; // DB row ID, used for settlement API calls
    contactId: string; // "you" or contact UUID
    share: number;
    settlements?: Settlement[];
}

export type SplitMode = "equal" | "exact";

export interface Split {
    mode: SplitMode;
    participants: SplitParticipant[];
}

export interface ContactBalance {
    owed: number;
    paid: number;
    outstanding: number;
}

export interface UnsettledSplit {
    expense: import("./expense").Expense;
    participant: SplitParticipant;
    paid: number;
    outstanding: number;
}

export type SplitStatus = "settled" | "partial" | "unpaid";
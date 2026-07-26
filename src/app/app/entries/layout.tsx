import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Entries",
    description: "View and manage your expense entries.",
};

export default function EntriesLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

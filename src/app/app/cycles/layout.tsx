import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Cycles",
    description: "Manage your expense tracking cycles.",
};

export default function CyclesLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

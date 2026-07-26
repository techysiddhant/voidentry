import type { Metadata } from "next";
import AppShell from "@/components/app-shell";

export const metadata: Metadata = {
    title: {
        default: "Dashboard",
        template: "%s | Voidentry",
    },
    robots: {
        index: false,
        follow: false,
    },
};

export default function UserRoutesLayout({ children }: { children: React.ReactNode }) {
    return <AppShell>{children}</AppShell>;
}

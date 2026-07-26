import type { Metadata } from "next";
import { Suspense } from "react";
import AuthLoading from "./loading";

export const metadata: Metadata = {
    title: "Sign In",
    description: "Sign in or create your Voidentry account to start tracking expenses.",
    robots: {
        index: false,
        follow: true,
    },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={<AuthLoading />}>
            {children}
        </Suspense>
    );
}
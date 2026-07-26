import type { Metadata } from "next";
import Footer from "@/components/footer";
import Header from "@/components/header";
import Features from "@/components/home/features";
import Hero from "@/components/home/hero";
import HowItWorks from "@/components/home/how-it-work";
import InsightsPreview from "@/components/home/insights-preview";
import Marquee from "@/components/home/marquee";
import { SITE_URL } from "@/lib/site-config";

export const metadata: Metadata = {
	title: "Voidentry — AI-Powered Expense Tracker for India",
	description:
		"Track your daily expenses effortlessly with AI-powered natural language parsing. Just type what you spent — Voidentry handles categorization, cycles, and insights. Built for India, in Rupees.",
	alternates: {
		canonical: "/",
	},
	openGraph: {
		title: "Voidentry — AI-Powered Expense Tracker for India",
		description:
			"Just type what you spent — Voidentry handles categorization, cycles, and insights. Built for India, in Rupees.",
		url: "/",
		type: "website",
	},
};

export default function Home() {
	const jsonLd = {
		"@context": "https://schema.org",
		"@type": "WebApplication",
		name: "Voidentry",
		url: SITE_URL,
		description:
			"AI-powered expense tracker that parses natural language into structured financial entries. Built for India, in Rupees.",
		applicationCategory: "FinanceApplication",
		operatingSystem: "Web",
		offers: {
			"@type": "Offer",
			price: "0",
			priceCurrency: "INR",
		},
	};

	return (
		<>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			<BetaRibbon />
			<Header />
			<Hero />
			<Marquee />
			<Features />
			<InsightsPreview />
			<HowItWorks />
			<Footer />
		</>
	);
}
function BetaRibbon() {
	return (
		<div className="border-b-2 border-ink bg-ink text-paper">
			<div className="mx-auto max-w-7xl px-6 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-widest">
				<span>
					<span className="text-pink">✦</span> Voidentry is in beta — expect rough edges.
				</span>
			</div>
		</div>
	);
}
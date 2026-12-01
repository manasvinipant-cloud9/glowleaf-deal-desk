import type { Metadata } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const head = Newsreader({ subsets: ["latin"], variable: "--font-head", display: "swap" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = { title: "Glowleaf Deal Desk", description: "Upload once. Hear back once." };

const NAV = [["/", "Deal Desk"], ["/simulate", "Simulator"], ["/outbox", "Outbox"], ["/how-it-works", "How it works"]];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:m-2 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
        <header className="border-b border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="font-serif text-xl font-semibold">Glowleaf Deal Desk</Link>
            <nav aria-label="Main" className="flex flex-wrap gap-1 text-[15px]">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="rounded-lg px-3 py-2 text-muted hover:bg-surface-2 hover:text-ink">{label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}

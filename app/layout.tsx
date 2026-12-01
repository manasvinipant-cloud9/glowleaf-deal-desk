import type { Metadata } from "next";
import { Instrument_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { Providers } from "./components/shell/Providers";

const head = Newsreader({ subsets: ["latin"], variable: "--font-head", display: "swap" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = { title: "Glowleaf Deal Desk", description: "AI-powered creator collaboration and negotiation operations. Upload once. Hear back once." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}

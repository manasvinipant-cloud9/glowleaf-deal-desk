"use client";
import { CircleHelp, ChevronDown, Leaf, Menu, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import pkg from "../../../package.json";
import { deriveIntegration } from "../data/derive";
import { useWorkspace } from "../data/WorkspaceProvider";
import { Dropdown } from "../ui/Dropdown";
import { HeaderSearch } from "./HeaderSearch";
import { Notifications } from "./Notifications";

const NAV: { href: string; label: string }[] = [
  { href: "/", label: "Overview" }, { href: "/deal-desk", label: "Deal Desk" }, { href: "/campaigns", label: "Campaigns" },
  { href: "/creators", label: "Creators" }, { href: "/negotiations", label: "Negotiations" }, { href: "/escalations", label: "Escalations" },
  { href: "/outbox", label: "Outbox" }, { href: "/simulate", label: "Simulator" }, { href: "/reports", label: "Reports" },
];

function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Glowleaf Deal Desk, home">
      <span className="inline-flex size-9 items-center justify-center rounded-[10px] bg-[var(--forest)] text-on-accent"><Leaf size={19} strokeWidth={1.75} aria-hidden /></span>
      <span className="font-serif text-[20px] font-semibold leading-none tracking-tight">Glowleaf <span className="text-[var(--forest)]">Deal Desk</span></span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { details } = useWorkspace();
  const [menu, setMenu] = useState(false);
  const integration = useMemo(() => deriveIntegration(details), [details]);
  const escalated = useMemo(() => details.reduce((n, d) => n + d.invites.filter((i) => i.state === "ESCALATED").length, 0), [details]);
  useEffect(() => setMenu(false), [path]);

  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const navLink = (n: { href: string; label: string }, mobile = false) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
      className={`${mobile ? "flex items-center justify-between px-3 py-3 text-[16px]" : "inline-flex items-center gap-2 px-3 py-2.5 text-[15px]"} relative rounded-[8px] font-medium transition-colors ${active(n.href) ? "text-[var(--forest)]" : "text-muted hover:text-ink"} ${!mobile && active(n.href) ? "after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-[var(--forest)]" : ""} ${mobile && active(n.href) ? "bg-sage-soft" : ""}`}>
      {n.label}
      {n.href === "/escalations" && escalated > 0 && <span className="tone-warning rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums">{escalated}</span>}
    </Link>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:p-2">Skip to content</a>
      <header className="glass sticky top-0 z-30 !rounded-none !border-x-0 !border-t-0 !shadow-none">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-2.5">
          <div className="lg:hidden">
            <button className="btn btn-ghost btn-sm !px-2" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              {menu ? <X size={20} strokeWidth={1.75} aria-hidden /> : <Menu size={20} strokeWidth={1.75} aria-hidden />}
            </button>
          </div>
          <Wordmark />
          <div className="mx-auto hidden w-full max-w-md md:block"><HeaderSearch /></div>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <Notifications />
            <Dropdown label="Help" width={230} trigger={<CircleHelp size={20} strokeWidth={1.75} aria-hidden />}
              items={[{ key: "how", label: "How it works", href: "/how-it-works" }, { key: "help", label: "Help and support", href: "/help" }, { key: "tpl", label: "Download Excel template", href: "/api/template", separatorBefore: true }]} />
            <Dropdown label="Account menu" width={290} trigger={<><span className="inline-flex size-8 items-center justify-center rounded-full bg-sage-soft text-[var(--sage-ink)]"><UserRound size={17} strokeWidth={1.75} aria-hidden /></span><ChevronDown size={15} strokeWidth={1.75} aria-hidden className="hidden sm:block" /></>}
              header={<div><p className="font-serif text-[18px]">Glowleaf workspace</p><p className="text-[13px] text-muted">No sign-in is needed for this workspace.</p></div>}
              items={[
                { key: "acct", label: "My account", href: "/settings?tab=account" },
                { key: "mail", label: "Email integration", href: "/settings?tab=email", hint: <span className={`tone-${integration.tone === "danger" ? "danger" : integration.tone === "success" ? "success" : integration.tone === "warning" ? "warning" : "neutral"} rounded-full px-2 py-0.5 text-[12px] font-semibold`}>{integration.label}</span> },
                { key: "notif", label: "Notification preferences", href: "/settings?tab=notifications" },
                { key: "set", label: "Settings", href: "/settings", separatorBefore: true },
                { key: "help", label: "Help", href: "/help" },
              ]} />
          </div>
        </div>
        <nav aria-label="Main" className="mx-auto hidden max-w-[1280px] gap-1 border-t border-line-soft px-3 lg:flex">{NAV.map((n) => navLink(n))}</nav>
        {menu && (
          <div className="border-t border-line-soft px-3 pb-3 pt-2 lg:hidden">
            <div className="mb-2 md:hidden"><HeaderSearch onNavigate={() => setMenu(false)} /></div>
            <nav aria-label="Main mobile" className="flex flex-col">{NAV.map((n) => navLink(n, true))}</nav>
          </div>
        )}
      </header>

      <main id="main" className="page-in mx-auto w-full max-w-[1280px] flex-1 px-4 py-7">{children}</main>

      <footer className="border-t border-line-soft">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-[13px] text-muted">
          <span className="flex items-center gap-2"><Leaf size={15} strokeWidth={1.75} aria-hidden /> Glowleaf Deal Desk · v{pkg.version}</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/how-it-works" className="hover:text-ink">How it works</Link>
            <Link href="/help" className="hover:text-ink">Help and support</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

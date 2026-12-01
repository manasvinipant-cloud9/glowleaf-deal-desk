import { Suspense } from "react";
import { OutboxCentre } from "../components/outbox/OutboxCentre";
export const metadata = { title: "Outbox · Glowleaf" };
export default function Page() { return <Suspense><OutboxCentre /></Suspense>; }

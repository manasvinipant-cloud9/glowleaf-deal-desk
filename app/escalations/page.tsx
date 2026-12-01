import { Suspense } from "react";
import { EscalationCentre } from "../components/escalations/EscalationCentre";
export const metadata = { title: "Escalations · Glowleaf" };
export default function Page() { return <Suspense><EscalationCentre /></Suspense>; }

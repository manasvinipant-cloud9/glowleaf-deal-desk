import { Suspense } from "react";
import { NegotiationCentre } from "../components/negotiations/NegotiationCentre";
export const metadata = { title: "Negotiations · Glowleaf" };
export default function Page() { return <Suspense><NegotiationCentre /></Suspense>; }

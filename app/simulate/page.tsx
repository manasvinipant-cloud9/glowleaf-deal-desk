import { Suspense } from "react";
import { SimulatorPage } from "../components/simulate/SimulatorPage";
export const metadata = { title: "Simulator · Glowleaf" };
export default function Page() { return <Suspense><SimulatorPage /></Suspense>; }

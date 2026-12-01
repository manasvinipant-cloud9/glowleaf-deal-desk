import { Suspense } from "react";
import { CreatorsPage } from "../components/creators/CreatorsPage";
export const metadata = { title: "Creators · Glowleaf" };
export default function Page() { return <Suspense><CreatorsPage /></Suspense>; }

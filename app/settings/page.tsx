import { Suspense } from "react";
import { SettingsPage } from "../components/settings/SettingsPage";
export const metadata = { title: "Settings · Glowleaf" };
export default function Page() { return <Suspense><SettingsPage /></Suspense>; }

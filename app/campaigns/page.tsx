import { Suspense } from "react";
import { CampaignsPage } from "../components/campaigns/CampaignsPage";
export const metadata = { title: "Campaigns · Glowleaf" };
export default function Page() { return <Suspense><CampaignsPage /></Suspense>; }

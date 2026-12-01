import { Suspense } from "react";
import { CampaignDetail } from "../../components/campaigns/CampaignDetail";
export const metadata = { title: "Campaign · Glowleaf" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense><CampaignDetail id={id} /></Suspense>;
}

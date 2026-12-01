import { Suspense } from "react";
import { CreatorProfile } from "../../components/creators/CreatorProfile";
export const metadata = { title: "Creator · Glowleaf" };
export default async function Page({ params }: { params: Promise<{ email: string }> }) {
  const { email } = await params;
  return <Suspense><CreatorProfile email={email} /></Suspense>;
}

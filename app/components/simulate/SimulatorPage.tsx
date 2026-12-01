"use client";
import { PageHeader } from "../ui/PageHeader";
import { Tabs } from "../ui/Tabs";
import { useQueryState } from "../ui/useQueryState";
import { LiveBatchSim } from "./LiveBatchSim";
import { Sandbox } from "./Sandbox";

export function SimulatorPage() {
  const [tab, setTab] = useQueryState("tab", "sandbox");
  return (
    <>
      <PageHeader eyebrow="Testing" title="Simulator" subtitle="Test the negotiation rules safely. The sandbox uses a pretend creator and changes nothing." />
      <Tabs label="Simulator mode" tabs={[{ key: "sandbox", label: "Sandbox (safe)" }, { key: "live", label: "Real campaign (advanced)" }]} active={tab} onChange={setTab} />
      <div className="mt-5" role="tabpanel">{tab === "live" ? <LiveBatchSim /> : <Sandbox />}</div>
    </>
  );
}

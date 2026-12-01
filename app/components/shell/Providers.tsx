"use client";
import type { ReactNode } from "react";
import { FilterProvider } from "../data/FilterProvider";
import { WorkspaceProvider } from "../data/WorkspaceProvider";
import { ToastProvider } from "../ui/Toast";
import { Shell } from "./Shell";

export function Providers({ children }: { children: ReactNode }) {
  return (<ToastProvider><WorkspaceProvider><FilterProvider><Shell>{children}</Shell></FilterProvider></WorkspaceProvider></ToastProvider>);
}

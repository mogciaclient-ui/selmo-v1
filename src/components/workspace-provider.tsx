"use client";
import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { Workspace } from "@/lib/workspace/paths";
const WorkspaceContext = createContext<Workspace>("sales");
export function WorkspaceProvider({ workspace, children }: { workspace: Workspace; children: ReactNode }) {
  const segment = usePathname().split("/")[1];
  const active = segment === "sales" || segment === "axcel" ? segment : workspace;
  return <WorkspaceContext.Provider value={active}>{children}</WorkspaceContext.Provider>;
}
export function useWorkspace() { return useContext(WorkspaceContext); }

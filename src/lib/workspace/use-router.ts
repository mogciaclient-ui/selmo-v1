"use client";
import { useMemo } from "react";
import { useRouter as useNextRouter } from "next/navigation";
import { useWorkspace } from "@/components/workspace-provider";
import { workspacePath } from "./paths";
export function useRouter() {
  const router = useNextRouter();
  const workspace = useWorkspace();
  return useMemo(() => ({
    ...router,
    push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(workspacePath(workspace, href), options),
    replace: (href: string, options?: Parameters<typeof router.replace>[1]) => router.replace(workspacePath(workspace, href), options),
  }), [router, workspace]);
}

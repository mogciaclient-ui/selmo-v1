"use client";
import Link from "next/link";
import { useWorkspace } from "./workspace-provider";
export function WorkspaceBanner({ canSwitch }: { canSwitch: boolean }) {
  const workspace = useWorkspace();
  return <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
    <span>{workspace === "axcel" ? "AXCEL" : "SALES"}</span>
    {canSwitch && <nav className="flex gap-4" aria-label="部門切り替え">
      <Link href="/sales" aria-current={workspace === "sales" ? "page" : undefined}>SALES</Link>
      <Link href="/axcel" aria-current={workspace === "axcel" ? "page" : undefined}>AXCEL</Link>
    </nav>}
  </div>;
}

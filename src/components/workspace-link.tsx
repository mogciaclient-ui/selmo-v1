"use client";
import Link from "next/link";
import { useWorkspace } from "./workspace-provider";
import type { ComponentProps } from "react";
import { workspacePath } from "@/lib/workspace/paths";
export default function WorkspaceLink(props: ComponentProps<typeof Link>) {
  const workspace = useWorkspace();
  const href = typeof props.href === "string" ? workspacePath(workspace, props.href) : { ...props.href, pathname: props.href.pathname ? workspacePath(workspace, props.href.pathname) : props.href.pathname };
  return <Link {...props} href={href} />;
}

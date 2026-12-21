"use client";
import Form from "next/form";
import { useWorkspace } from "./workspace-provider";
import type { ComponentProps } from "react";
import { workspacePath } from "@/lib/workspace/paths";
export default function WorkspaceForm(props: ComponentProps<typeof Form>) {
  const workspace = useWorkspace();
  const action = typeof props.action === "string" ? workspacePath(workspace, props.action) : props.action;
  return <Form {...props} action={action} />;
}

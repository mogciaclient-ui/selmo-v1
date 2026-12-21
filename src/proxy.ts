import { NextResponse, type NextRequest } from "next/server";
import { isBusinessPath } from "./lib/workspace/paths";

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const match = url.pathname.match(/^\/(sales|axcel)(?=\/|$)/);
  const headers = new Headers(request.headers);
  // Never trust a scope supplied by a browser or a direct API caller.
  headers.delete("x-selmo-workspace");
  headers.delete("x-selmo-legacy-path");
  if (match) {
    const internal = url.pathname.slice(match[0].length) || "/";
    if (match[1] === "axcel") {
      const aliases: Record<string,string> = {"/action-plan":"/actions","/results":"/actions","/dashboard":"/summary","/reports":"/summary","/analysis":"/summary","/opportunities":"/actions","/targets":"/customers","/products":"/customers","/checksheets":"/actions","/manuals":"/actions","/roleplay":"/actions","/activities":"/actions"};
      const root = "/"+internal.split("/")[1];
      if (aliases[root]) {
        if (request.method !== "GET" && request.method !== "HEAD") return new NextResponse("このAXCEL画面は新しい行動管理・顧客管理へ移行しました。", {status:410});
        url.pathname = "/axcel"+aliases[root];
        return NextResponse.redirect(url);
      }
    }
    const nativeAxcel = match[1] === "axcel" && /^\/(?:actions|customers|summary|settings|export)(?:\/|$)/.test(internal);
    if (match[1] === "axcel" && (internal === "/" || nativeAxcel)) {
      headers.set("x-selmo-workspace", "axcel");
      return NextResponse.next({ request: { headers } });
    }
    if (!isBusinessPath(internal)) return new NextResponse("Not found", { status: 404 });
    headers.set("x-selmo-workspace", match[1]);
    url.pathname = internal;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  // Legacy links, form submissions and shared APIs retain the visible workspace.
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const source = new URL(referer);
      const scope = source.origin === url.origin && source.pathname.match(/^\/(sales|axcel)(?=\/|$)/)?.[1];
      if (scope) headers.set("x-selmo-workspace", scope);
    } catch { /* Authentication still derives the user's home workspace. */ }
  }
  if (isBusinessPath(url.pathname)) headers.set("x-selmo-legacy-path", url.pathname + url.search);
  return NextResponse.next({ request: { headers } });
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

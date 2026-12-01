import { replayAvailable } from "@/lib/seqmo/replay-availability";
import { createSeqmoBrowserRelay } from "@seqmo/nextjs";
import { getCurrentUser } from "@/lib/auth/get-current-user";
import { settingsFor, identity } from "@/lib/seqmo/server";
export const runtime = "nodejs";
export async function GET() {
  const context = await getCurrentUser();
  if (!context) return new Response(null, { status: 401 });
  const settings = settingsFor(context.organizationId);
  const replay = settings?.replay === true ? await replayAvailable(settings) : false;
  return Response.json({ enabled: !!settings, replay, bufferMs: 60_000, maxBytes: 500_000 }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: Request) {
  const context = await getCurrentUser(); if (!context) return new Response(null, { status: 401 });
  const settings = settingsFor(context.organizationId); if (!settings) return new Response(null, { status: 204 });
  const origin = process.env.SEQMO_APPLICATION_ORIGIN;
  if (!origin) return new Response(null, { status: 503 });
  return createSeqmoBrowserRelay({ ...settings, allowReplay: settings.replay === true, origin, authenticate: async () => identity(context, settings) })(request);
}

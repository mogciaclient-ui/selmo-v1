type ReplaySettings = { endpoint: string; projectId: string; ingestKey: string };
const checks = new Map<string, { expiresAt: number; value: Promise<boolean> }>();

// Cache only the monitoring capability, never authentication or protection decisions.
// Concurrent page loads share the same bounded remote check.
export function replayAvailable(settings: ReplaySettings): Promise<boolean> {
  const key = JSON.stringify([settings.endpoint, settings.projectId, settings.ingestKey]);
  const now = Date.now();
  const existing = checks.get(key);
  if (existing && existing.expiresAt > now) return existing.value;
  if (checks.size >= 100) checks.delete(checks.keys().next().value!);
  const value = (async () => {
    try {
      const response = await fetch(new URL('/v1/replays', settings.endpoint), {
        headers: { authorization: `Bearer ${settings.ingestKey}`, 'x-seqmo-project': settings.projectId },
        signal: AbortSignal.timeout(3000), redirect: 'error', cache: 'no-store',
      });
      if (!response.ok) { await response.body?.cancel(); return false; }
      return (await response.json()).enabled === true;
    } catch { return false; }
  })();
  checks.set(key, { expiresAt: now + 30_000, value });
  return value;
}

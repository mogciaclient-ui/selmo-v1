"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { sameReportValues } from '@/domain/activities/report-form-values';
import type { ReportValues } from './report-form-context';

export type DraftSnapshot = { base: string; draft: { values: ReportValues; revision: number; updated_at: string } | null };
export function useReportAutosave(activityId: string, initial: DraftSnapshot, values: ReportValues, stopped: boolean) {
  const revision = useRef(initial.draft?.revision ?? 0);
  const saved = useRef(JSON.stringify(values));
  const [lastSavedValues, setLastSavedValues] = useState(() => JSON.stringify(values));
  const latest = useRef(values);
  const busy = useRef(false);
  const stoppedRef = useRef(stopped);
  const conflict = useRef(false);
  const [hasConflict, setHasConflict] = useState(false);
  const [message, setMessage] = useState(initial.draft ? '下書きを復元しました。' : '入力内容は自動で下書き保存されます。');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => { latest.current = values; stoppedRef.current = stopped; }, [values, stopped]);
  const flush = useCallback(async (force = false) => {
    const sentValues = { ...latest.current };
    const snapshot = JSON.stringify(sentValues);
    const sentRevision = revision.current;
    let failureStatus: number | undefined;
    if (busy.current || (!force && stoppedRef.current) || conflict.current) return false;
    if (snapshot === saved.current) return true;
    busy.current = true; setSaving(true); setError(false); setMessage('下書きを保存しています…');
    try {
      const response = await fetch(`/api/activities/${activityId}/draft`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: initial.base, revision: sentRevision, values: sentValues }), signal: AbortSignal.timeout(10000), keepalive: snapshot.length < 16000 });
      const body = await response.json();
      if (!response.ok) { failureStatus = response.status; throw new Error(body.message); }
      revision.current = body.revision; saved.current = snapshot; setLastSavedValues(snapshot);
      setMessage(`下書き保存済み（${new Date(body.updatedAt).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' })}）`);
      return true;
    } catch (cause) {
      // The server may have committed a save even if its acknowledgement was
      // lost. Read back before retrying with an outdated revision number.
      if (failureStatus !== 400 && failureStatus !== 403) {
        try {
          const response = await fetch(`/api/activities/${activityId}/draft`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
          if (response.ok) {
            const current: DraftSnapshot = await response.json();
            if (current.base === initial.base && current.draft && current.draft.revision > sentRevision && sameReportValues(current.draft.values, sentValues)) {
              revision.current = current.draft.revision; saved.current = snapshot; setLastSavedValues(snapshot);
              setError(false); setMessage('下書き保存済み（サーバーへの保存を再確認しました）');
              return true;
            }
          }
        } catch { /* Keep the original error and all current input on screen. */ }
      }
      if (failureStatus === 409) { conflict.current = true; setHasConflict(true); }
      setError(true); setMessage(cause instanceof Error ? cause.message : '下書きを保存できませんでした。入力内容はこの画面に保持しています。');
      return false;
    } finally { busy.current = false; setSaving(false); }
  }, [activityId, initial.base]);
  useEffect(() => {
    if (stopped) return;
    const timer = setTimeout(() => { void flush(); }, 1200);
    return () => clearTimeout(timer);
  }, [values, stopped, flush]);
  useEffect(() => {
    const tick = setInterval(() => { void flush(); }, 10000);
    const hide = () => { if (document.visibilityState === 'hidden') void flush(); };
    const unload = (event: BeforeUnloadEvent) => {
      if (!stoppedRef.current && JSON.stringify(latest.current) !== saved.current) { event.preventDefault(); event.returnValue = ''; void flush(); }
    };
    document.addEventListener('visibilitychange', hide);
    const leave = () => { void flush(); };
    window.addEventListener('pagehide', leave);
    window.addEventListener('online', leave);
    window.addEventListener('beforeunload', unload);
    return () => { clearInterval(tick); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', leave); window.removeEventListener('online', leave); window.removeEventListener('beforeunload', unload); };
  }, [flush]);
  async function prepareSubmission() {
    while (busy.current) await new Promise(resolve => setTimeout(resolve, 50));
    if (!await flush(true)) return null;
    return { revision: revision.current, base: initial.base };
  }
  return { message: !error && !saving && JSON.stringify(values) !== lastSavedValues ? "変更を下書き保存待ちです…" : message, saving, error, flush, prepareSubmission, conflict: hasConflict };
}

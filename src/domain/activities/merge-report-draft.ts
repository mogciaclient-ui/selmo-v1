type Values = Record<string, string>;

// Merge only independent edits. A newer draft never silently overwrites a
// different edit to the same field in the current form.
export function mergeReportDraft(base: Values, local: Values, remote: Values) {
  const values: Values = {};
  const conflicts: string[] = [];
  for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
    if (key === '__editedFields') {
      const fields = new Set<string>();
      for (const raw of [base[key], local[key], remote[key]]) {
        try { const list: unknown = JSON.parse(raw ?? '[]'); if (Array.isArray(list)) for (const field of list) if (typeof field === 'string') fields.add(field); } catch { /* Older drafts may not have metadata. */ }
      }
      values[key] = JSON.stringify([...fields]);
      continue;
    }
    const localChanged = local[key] !== base[key];
    const remoteChanged = remote[key] !== base[key];
    if (localChanged && remoteChanged && local[key] !== remote[key]) conflicts.push(key);
    const value = localChanged ? local[key] : remote[key];
    if (value !== undefined) values[key] = value;
  }
  return { values, conflicts };
}

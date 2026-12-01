export type CustomerListQuery = Record<string, string | string[] | undefined>;
export function customerListPlan(query: CustomerListQuery) {
  const related = ['customerTypes', 'customerContact', 'product', 'statuses', 'salesType', 'salesProcess', 'opportunityCount', 'activityCount', 'activityFrom', 'activityTo'];
  const needsRelatedFilter = related.some(key => Array.isArray(query[key]) ? query[key].some(Boolean) : Boolean(query[key]));
  const hasPatternAlias = ["customerName", "address", "prefecture"].some(key => String(query[key] ?? "").includes("*"));
  const rawPage = Number(query.page);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  return { databasePaging: !needsRelatedFilter && !hasPatternAlias, page, pageSize: 20, offset: (page - 1) * 20 };
}
export function literalContains(value: string) {
  return `%${value.trim().replace(/[\\%_]/g, '\\$&')}%`;
}

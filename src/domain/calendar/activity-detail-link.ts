import type { DashboardActivity } from '../dashboard/types.ts';

export function calendarActivityDetailHref(activity: DashboardActivity, ownActivity: boolean): string | null {
  const opportunityId = activity.scheduleDetails?.opportunityId;
  if (ownActivity && typeof opportunityId === 'string' && opportunityId) {
    return `/opportunities/${encodeURIComponent(opportunityId)}?activityId=${encodeURIComponent(activity.id)}#activity-detail`;
  }
  const customerId = activity.customerExternalId || activity.customerId;
  if (!customerId) return null;
  const customerHref = `/customers/${encodeURIComponent(customerId)}`;
  return ownActivity ? `${customerHref}?section=activities&activityId=${encodeURIComponent(activity.id)}#activities` : customerHref;
}

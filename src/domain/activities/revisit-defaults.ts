// Only persistent customer / negotiation information belongs to the next visit.
// Dates, results, transcripts, amounts won, and this visit's notes stay independent.
const inheritedFields = [
  'confidence', 'collaborationProposal',
  'dealChange', 'customerAttribute', 'appointmentOwnerId',
  'fieldOwnerId', 'companionOwnerId', 'appointmentType', 'negotiator',
  'negotiatorTitle', 'dealStage', 'vendor', 'model', 'proposedModel',
  'currentLeaseCompany', 'leaseCompany', 'currentLeaseFee', 'proposedLeaseFee',
  'remainingLeasePayments', 'pricingSetting',
] as const;

export function revisitDefaults(common: Record<string, unknown>, individual: Record<string, unknown>) {
  const source = { ...common, ...individual };
  const values: Record<string, string | string[]> = {};
  for (const name of inheritedFields) {
    const value = source[name];
    if (typeof value === 'string' || typeof value === 'number') values[name] = String(value).replaceAll('=>', '→');
    else if (Array.isArray(value) && value.every(item => typeof item === 'string')) values[name] = value;
  }
  if (typeof common.product === 'string') values.product = common.product;
  return values;
}

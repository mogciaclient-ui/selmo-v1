export function scheduleDuplicateKey(customerId: string, startsAt: string, endsAt: string) {
  return JSON.stringify([customerId, startsAt, endsAt]);
}

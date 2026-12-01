export function postalDigits(value: string) {
  return value.normalize('NFKC').replace(/[^0-9]/g, '');
}
export function formatPostalCode(value: string) {
  const digits = postalDigits(value);
  return digits.length > 3 ? `${digits.slice(0, 3)}-${digits.slice(3)}` : digits;
}
export function validPostalCode(value: string) {
  return value === '' || /^[0-9]{3}-[0-9]{4}$/.test(value);
}

export function timeOptions(interval: 15 | 30, existing = ''): string[] {
  const options = Array.from({ length: 1440 / interval }, (_, index) => {
    const minutes = index * interval;
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  });
  // Preserve saved times without silently rounding existing appointments.
  if (/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(existing) && !options.includes(existing)) options.push(existing);
  return options.sort();
}

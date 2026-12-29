/** Check a required lookup at the point where its result is consumed. */
export function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('Missing required entry.');
  return value;
}

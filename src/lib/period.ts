export function periodRange(days: number, now: number = Date.now()) {
  return { from: new Date(now - days * 86_400_000).toISOString(), to: new Date(now + 86_400_000).toISOString() };
}

export function matchesIndexNowRevision(expected: string): boolean {
  const deployed = process.env.APP_REVISION?.trim();
  return /^[a-f0-9]{40}$/.test(expected) && deployed === expected;
}

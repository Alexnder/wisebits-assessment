export function uppercaseFirst(name: string | undefined): string {
  return name?.[0]?.toUpperCase() ?? '?';
}

export function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return 'now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return d.toLocaleDateString();
}

export function getOtherParticipant<T extends { _id: string }>(
  participants: T[],
  myId: string,
): T | null {
  return participants.find((p) => p._id !== myId) ?? null;
}

export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}

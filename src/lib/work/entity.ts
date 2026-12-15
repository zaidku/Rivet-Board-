export function entityPath(id: string) {
  return `/entity/${encodeURIComponent(id)}`;
}

export function entityKeyFromPath(path: string) {
  const match = /^\/entity\/([^/?#]+)/.exec(path);
  return match ? decodeURIComponent(match[1]) : null;
}

export function readEntityKey(value: string): string | null {
  const text = value.trim();
  const direct = /^(?:#)?(\d+)$/.exec(text);
  if (direct) return direct[1];
  const id = /^([A-Za-z][A-Za-z0-9]*-[A-Za-z0-9]+)$/.exec(text);
  if (id) return id[1];
  const path = /\/entity\/([^/?#\s]+)/.exec(text);
  return path ? decodeURIComponent(path[1]) : null;
}

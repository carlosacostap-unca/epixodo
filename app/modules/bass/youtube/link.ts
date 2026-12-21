export function validVideoId(id: unknown): id is string {
  return typeof id === "string" && /^[\w-]{11}$/.test(id);
}

// Keep only the video reference. Never use a pasted URL as an iframe source.
export function videoId(value: string): string | null {
  const text = value.trim();
  if (!/^https:\/\//i.test(text) || /[\s<>\\]/.test(text)) return null;
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.username || url.password || url.port) return null;
  const short = url.hostname === "youtu.be";
  if (!short && !["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) return null;

  const ids = url.searchParams.getAll("v");
  if (!short && url.pathname === "/watch") {
    return ids.length === 1 && validVideoId(ids[0]) ? ids[0] : null;
  }
  if (ids.length) return null;
  const path = short ? /^\/([\w-]{11})\/?$/ : /^\/shorts\/([\w-]{11})\/?$/;
  return path.exec(url.pathname)?.[1] ?? null;
}

import { createHash } from "node:crypto";
import type { WorkspaceData } from "./tasks";

// Route handlers may be bundled separately in the same Next.js process.
const state = globalThis as typeof globalThis & { epixodoWorkspaceWrites?: Map<string, Promise<void>> };
const writes = state.epixodoWorkspaceWrites ??= new Map();

export function workspaceTag(data: WorkspaceData) {
  return '"' + createHash("sha256").update(JSON.stringify(data)).digest("base64url") + '"';
}

export async function withWorkspaceWrite<T>(owner: string, write: () => Promise<T>): Promise<T> {
  const previous = writes.get(owner) ?? Promise.resolve();
  const result = previous.then(write);
  const done = result.then(() => {}, () => {});
  writes.set(owner, done);
  try {
    return await result;
  } finally {
    if (writes.get(owner) === done) writes.delete(owner);
  }
}

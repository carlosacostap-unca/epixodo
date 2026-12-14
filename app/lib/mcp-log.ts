import { PocketBaseValidationError } from "./pocketbase-server";

// Keep diagnostics on the server. Never log tool arguments, credentials or record bodies.
export function logMcpError(stage: string, error: unknown) {
  if (error instanceof PocketBaseValidationError) {
    const { method, collection, fields } = error;
    console.error(`[MCP] ${stage}`, { method, collection, fields });
    return;
  }
  if (!(error instanceof Error)) {
    console.error(`[MCP] ${stage}`, "Unexpected exception", typeof error);
    return;
  }
  const message = error.message.replace(/^(PocketBase \d+):[\s\S]*/, "$1")
    .replace(/(?:Bearer\s+\S+|epx_[\w-]{43})/gi, "[redacted]");
  const stack = error.stack?.split("\n").filter((line) => /^\s+at /.test(line)).join("\n");
  console.error(`[MCP] ${stage}`, { name: error.name, message, stack });
}

import { handleMcp } from "../../lib/mcp-server";
import { logMcpError } from "../../lib/mcp-log";

async function handle(request: Request) {
  try {
    return await handleMcp(request);
  } catch (error) {
    logMcpError("HTTP", error);
    return Response.json({ error: "El servicio MCP no está disponible." }, { status: 503 });
  }
}
export const POST = handle;
export const GET = handle;
export const DELETE = handle;

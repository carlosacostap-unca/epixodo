import { handleMcp } from "../../lib/mcp-server";

async function handle(request: Request) {
  try {
    return await handleMcp(request);
  } catch {
    return Response.json({ error: "El servicio MCP no está disponible." }, { status: 503 });
  }
}
export const POST = handle;
export const GET = handle;
export const DELETE = handle;

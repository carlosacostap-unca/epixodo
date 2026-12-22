import { getAuthenticatedUser } from "../../../lib/auth";
import { action, jsonBody, resolveAction, ServiceError } from "../../../modules/bass/discovery/provider";

const usage = new Map<string,{until:number;count:number}>();
function allowed(owner:string) {
  const now = Date.now();
  for (const [id,slot] of usage) if (slot.until<=now) usage.delete(id);
  const slot = usage.get(owner) ?? {until:now+60000,count:0};
  usage.set(owner,slot);
  return ++slot.count<=30;
}

function respond(body:unknown,status=200) {
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request) {
  // Next can construct request.url with the internal listener's hostname.
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (request.headers.get("origin")!==url.protocol+"//"+host ||
      (request.headers.has("sec-fetch-site") && request.headers.get("sec-fetch-site")!=="same-origin"))
    return respond({error:"Origen inválido."},403);
  try {
    const user = await getAuthenticatedUser();
    if (!user) return respond({error:"Iniciá sesión para buscar canciones."},401);
    if (!user.policy.areas.includes("workspace") || request.headers.get("X-Workspace-Owner")!==user.id)
      return respond({error:"No tenés acceso a esta búsqueda."},403);
    const parsed = action.safeParse(await jsonBody(request,2048).catch(()=>null));
    if (!parsed.success || (parsed.data.op==="search" && !parsed.data.title && !parsed.data.artist))
      return respond({error:"Revisá los datos de la consulta."},400);
    if (parsed.data.op!=="settings" && !allowed(user.id))
      return respond({error:"Alcanzaste el límite de consultas. Volvé a probar en un minuto."},429);
    return respond(await resolveAction(parsed.data,request.signal));
  } catch (error) {
    if (error instanceof ServiceError) return respond({error:error.message},error.status);
    return respond({error:"No se pudo completar la consulta."},502);
  }
}

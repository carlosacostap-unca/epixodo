import { redirect } from "next/navigation";
import { getPageUser } from "../../lib/auth";
import { listAccounts, ownerKey } from "../../lib/access-store";
import { AccessScreen } from "../../modules/access/screen";

export async function generateMetadata() {
  const user = await getPageUser();
  return { title: user?.view === "admin" ? "Usuarios y agentes | Epixodo" : "Mi agente MCP | Epixodo" };
}

export default async function UsersPage() {
  const user = await getPageUser();
  if (!user) redirect("/");
  const [accounts, credential] = await Promise.all([
    user.view === "admin" ? listAccounts() : Promise.resolve([]),
    ownerKey(user.id),
  ]);
  return <AccessScreen key={user.id + user.view} user={user} accounts={accounts} hasKey={Boolean(credential)} />;
}

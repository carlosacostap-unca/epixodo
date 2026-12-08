import { redirect } from "next/navigation";
import { getPageUser } from "../../lib/auth";
import { listAccounts, ownerKey } from "../../lib/access-store";
import { AccessScreen } from "../../modules/access/screen";

export const metadata = { title: "Usuarios y agentes | Epixodo" };

export default async function UsersPage() {
  const user = await getPageUser();
  if (!user) redirect("/");
  const [accounts, credential] = await Promise.all([
    user.admin ? listAccounts() : Promise.resolve([]),
    ownerKey(user.id),
  ]);
  return <AccessScreen user={user} accounts={accounts} hasKey={Boolean(credential)} />;
}

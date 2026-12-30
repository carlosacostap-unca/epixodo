import { redirect } from "next/navigation";
import LoginForm from "../../components/login-form";
import { getPageUser } from "../../lib/auth";
import PocketScreen from "../../modules/pocket/screen";

export default async function PocketPage({ searchParams }: PageProps<"/pocket">) {
  const user = await getPageUser();
  if (!user) return <LoginForm returnHref="/pocket" />;
  if (!user.policy.areas.includes("workspace")) redirect("/");
  return <PocketScreen key={user.id} owner={user.id} companion={user.policy.areas.includes("companion")}
    automatic={(await searchParams).auto === "1"} />;
}

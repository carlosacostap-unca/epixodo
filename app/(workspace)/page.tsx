import { redirect } from "next/navigation";
import LoginForm from "../components/login-form";
import ModuleLauncher from "../components/module-launcher";
import { getPageUser } from "../lib/auth";
import { reminderReturnHref } from "../lib/item-reminders";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { recordatorio, elemento } = await searchParams;
  const returnHref = reminderReturnHref(recordatorio, elemento);
  const user = await getPageUser();
  if (user) {
    if (returnHref) redirect(returnHref);
    return <ModuleLauncher areas={user.policy.areas} admin={user.view === "admin"} />;
  }
  return <LoginForm returnHref={returnHref} />;
}

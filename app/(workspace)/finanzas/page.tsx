import { redirect } from "next/navigation";
import FinanceScreen from "../../modules/finance/screen";
import { getPageUser } from "../../lib/auth";
import { reminderSignInHref } from "../../lib/item-reminders";

export const metadata = { title: "Finanzas | Epixodo" };

export default async function FinancePage({ searchParams }: PageProps<"/finanzas">) {
  const { desdeEntrada, pago } = await searchParams;
  const paymentId = typeof pago === "string" ? pago : undefined;
  const user = await getPageUser();
  if (!user) redirect(reminderSignInHref("payment", paymentId));
  if (!user.policy.areas.includes("workspace")) redirect("/");
  return <FinanceScreen returnEntryId={typeof desdeEntrada === "string" ? desdeEntrada : undefined} initialPaymentId={paymentId} />;
}

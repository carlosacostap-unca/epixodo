import { destinationArea } from "../../lib/access";
import { notFound, redirect } from "next/navigation";
import TaskManager from "../../components/task-manager";
import { getPageUser } from "../../lib/auth";
import { destinations, resolveWorkspaceView } from "../../lib/module-navigation";
import { isValidDateOnly } from "../../lib/tasks";
import { reminderSignInHref } from "../../lib/item-reminders";
import AgendaScreen from "../../modules/agenda/screen";
import CompanionScreen from "../../modules/companion/screen";
import DailyReviewScreen from "../../modules/daily-review/screen";
import ExpectationsScreen from "../../modules/expectations/screen";
import NutritionScreen from "../../modules/nutrition/screen";
import BassScreen from "../../modules/bass/screen";
import ElitaScreen from "../../modules/elita/screen";
import EnglishScreen from "../../modules/english/screen";

export default async function AreaPage({ params, searchParams }: PageProps<"/[area]">) {
  const { area } = await params;
  const destination = destinations.find(({ id }) => id === area);
  if (!destination) notFound();
  const { vista, asunto, fecha, espera } = await searchParams;
  const expectationId = typeof espera === "string" ? espera : undefined;
  const user = await getPageUser();
  if (!user) redirect(area === "esperas" ? reminderSignInHref("expectation", expectationId) : "/");
  if (!user.policy.areas.includes(destinationArea(area))) redirect("/");

  const view = resolveWorkspaceView(destination.views, vista);
  if (view === "finances" || view === "capture" || view === "inbox") notFound();
  if (view === "expectations") return <ExpectationsScreen key={expectationId} initialExpectationId={expectationId} />;
  if (view === "nutrition") return <NutritionScreen />;
  if (view === "bass") return <BassScreen key={user.id} owner={user.id} />;
  if (view === "elita") return <ElitaScreen key={user.id} owner={user.id} />;
  if (view === "english") return <EnglishScreen key={user.id} owner={user.id} review={vista === "repaso"} />;
  if (view === "companion") return <CompanionScreen />;
  if (view === "daily-review") return <DailyReviewScreen />;
  if (view === "ideal-day" || view === "locations") {
    const date = typeof fecha === "string" && isValidDateOnly(fecha) ? fecha : undefined;
    return <AgendaScreen key={`${view}:${date ?? ""}`} view={view} initialDate={date} />;
  }
  const subjectId = view === "subjects" && typeof asunto === "string" ? asunto : null;

  return (
    <TaskManager
      key={subjectId ?? view}
      activeView={view}
      tabs={destination.views}
      initialSubjectId={subjectId}
    />
  );
}

import { Suspense, type ReactNode } from "react";
import WorkspaceProvider from "../components/workspace-provider";
import WorkspaceNavigation from "../components/workspace-navigation";
import { getPageUser } from "../lib/auth";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const user = await getPageUser();
  if (!user) return children;

  return (
    <WorkspaceProvider key={user.id} owner={user.id} enabled={user.policy.areas.includes("workspace")}>
      <Suspense><WorkspaceNavigation areas={user.policy.areas} view={user.view} switchOwner={user.admin ? user.id : undefined} /></Suspense>
      {children}
    </WorkspaceProvider>
  );
}

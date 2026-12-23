import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";

export const metadata: Metadata = {
  title: "Player dashboard — TurfBook",
  description: "Your TurfBook player dashboard.",
};

export default function PlayerDashboardPage() {
  return (
    <RequireAuth allowedRole="player">
      <RoleDashboard role="player" />
    </RequireAuth>
  );
}

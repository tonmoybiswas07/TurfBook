import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";

export const metadata: Metadata = {
  title: "Owner dashboard — TurfBook",
  description: "Your TurfBook turf owner dashboard.",
};

export default function OwnerDashboardPage() {
  return (
    <RequireAuth allowedRole="owner">
      <RoleDashboard role="owner" />
    </RequireAuth>
  );
}

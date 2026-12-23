import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";

export const metadata: Metadata = {
  title: "Admin dashboard — TurfBook",
  description: "Your TurfBook admin dashboard.",
};

export default function AdminDashboardPage() {
  return (
    <RequireAuth allowedRole="admin">
      <RoleDashboard role="admin" />
    </RequireAuth>
  );
}

import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";

export const metadata: Metadata = {
  title: "Add a turf — TurfBook admin dashboard",
  description: "Create a new turf listing on TurfBook.",
};

export default function NewAdminTurfPage() {
  return (
    <RequireAuth allowedRole="admin">
      <TurfFormPage role="admin" mode="create" />
    </RequireAuth>
  );
}

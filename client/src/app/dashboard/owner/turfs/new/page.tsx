import type { Metadata } from "next";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { TurfFormPage } from "@/components/turfs/TurfFormPage";

export const metadata: Metadata = {
  title: "Add a turf — TurfBook owner dashboard",
  description: "Publish a new sports turf in the TurfBook directory.",
};

export default function NewOwnerTurfPage() {
  return (
    <RequireAuth allowedRole="owner">
      <TurfFormPage role="owner" mode="create" />
    </RequireAuth>
  );
}

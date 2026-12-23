import { Suspense, type ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar, NavbarFallback } from "@/components/layout/Navbar";

/** Public marketing/directory pages share the site header and footer. */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <Suspense fallback={<NavbarFallback />}>
        <Navbar />
      </Suspense>
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </div>
  );
}

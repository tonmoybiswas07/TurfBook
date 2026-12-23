import { Suspense } from "react";
import { Faq } from "@/components/landing/Faq";
import { Features } from "@/components/landing/Features";
import { GetStarted } from "@/components/landing/GetStarted";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { OwnersCta } from "@/components/landing/OwnersCta";
import { Roles } from "@/components/landing/Roles";
import { SportsMarquee } from "@/components/landing/SportsMarquee";
import { Footer } from "@/components/layout/Footer";
import { Navbar, NavbarFallback } from "@/components/layout/Navbar";

export default function HomePage() {
  return (
    <div id="top" className="flex flex-1 flex-col">
      <Suspense fallback={<NavbarFallback />}>
        <Navbar />
      </Suspense>

      <main className="flex-1">
        <Hero />
        <SportsMarquee />
        <HowItWorks />
        <Features />
        <Roles />
        <OwnersCta />
        <Faq />
        <GetStarted />
      </main>

      <Footer />
    </div>
  );
}

import { PlusIcon } from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const FAQS = [
  {
    question: "What is TurfBook?",
    answer:
      "TurfBook is a sports turf booking platform that brings players, turf owners and admins onto one simple, modern web app. Players find and reserve pitches, owners manage their venues, and admins keep everything running smoothly.",
  },
  {
    question: "How does booking a turf work?",
    answer:
      "Turf listings and live booking arrive in Stage 3. Once they are live, you will browse verified turfs, pick an open slot and pay securely through Stripe. Your booking will be confirmed instantly — no phone calls or back-and-forth messages.",
  },
  {
    question: "How will turf owners get paid?",
    answer:
      "Owners will connect a payout account, and payments collected through Stripe Checkout will be tracked in the owner dashboard. Earnings and booking history stay in one place.",
  },
  {
    question: "Is TurfBook available right now?",
    answer:
      "TurfBook is being built in stages. Stage 1 delivered the foundation and this landing page. Stage 2 — live now — adds secure accounts: email/password login, Google sign-in, role-protected dashboards and the database models for users, turfs, slots, bookings and payments. Turf listings, booking and payments are coming in Stage 3.",
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      className="border-t border-white/[0.06] pt-20 pb-12 sm:pt-28 sm:pb-16"
    >
      <div className="mx-auto w-full max-w-3xl px-5 sm:px-8">
        <SectionHeading
          align="center"
          eyebrow="Questions"
          title={
            <>
              Frequently asked <span className="text-pitch-400">questions.</span>
            </>
          }
          description="Everything you need to know about TurfBook before the first whistle."
        />

        <div className="mt-10 space-y-3 lg:mt-12">
          {FAQS.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-2xl border border-white/[0.08] bg-navy-900/60 transition-colors open:border-pitch-400/35 open:bg-navy-900"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-left text-base font-semibold text-white [&::-webkit-details-marker]:hidden sm:px-6">
                {faq.question}
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-pitch-400 transition-transform duration-300 group-open:rotate-45">
                  <PlusIcon className="size-4" />
                </span>
              </summary>
              <p className="px-5 pb-6 text-sm leading-relaxed text-mist-300 sm:px-6 sm:text-base">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

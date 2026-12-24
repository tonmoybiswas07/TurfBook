import { PlusIcon } from "@/components/ui/Icons";
import { SectionHeading } from "./SectionHeading";

const FAQS = [
  {
    question: "What is TurfBook?",
    answer:
      "TurfBook is a sports turf booking platform that brings players, turf owners and admins onto one simple, modern web app. It includes a public turf directory, turf and slot management, a full booking request loop, and online payments through Stripe Checkout in test mode.",
  },
  {
    question: "How do I find a turf on TurfBook?",
    answer:
      "Open the Browse turfs directory to search active listings by name or amenity, filter by city, sport and hourly price, and sort the results however you like. Click any turf to see its photos, sports, amenities, opening hours and full address.",
  },
  {
    question: "How do turf owners manage their venues?",
    answer:
      "Owners add turfs from the owner dashboard, then publish hourly slots for each venue inside its opening hours. Slots cannot overlap, past dates are rejected and a booked slot is locked so reservations can't be moved. Owners approve or reject booking requests from the same dashboard.",
  },
  {
    question: "What can admins do?",
    answer:
      "Admins have full access to every listing, slot and booking on TurfBook from the admin dashboard. They can search, filter, edit or delete turfs, manage slots for any venue, approve, reject, cancel or complete bookings, and review every payment record with its Stripe status. They also manage every user account — searching players, owners and admins, changing roles, and blocking or unblocking anyone abusing the platform.",
  },
  {
    question: "Is TurfBook available right now?",
    answer:
      "Yes — TurfBook is built in stages. Stage 1 delivered the foundation and the landing page. Stage 2 added secure accounts: email/password login, Google sign-in and role-protected dashboards. Stage 3 added the public turf directory, detailed venue pages and full turf management. Stage 4 brought hourly slot management, booking requests, owner approvals and cancellations. Stage 5 added Stripe Checkout payments in test mode, webhook verification and payment history. Stage 6 — live now — adds role dashboards with live statistics and charts, plus admin user management with search, role changes and block/unblock.",
  },
  {
    question: "How do online payments work?",
    answer:
      "Players press Pay now on a booking and are sent to Stripe Checkout (test mode, no real money). TurfBook never trusts the browser redirect: only a signature-verified webhook from Stripe marks a payment as paid, so amounts, currencies and duplicate events are all checked on the server.",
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

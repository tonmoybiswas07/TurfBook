import Link from "next/link";
import { Section } from "@/components/dashboard/Section";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { BarChart } from "@/components/dashboard/Charts";
import { RecentBookingList } from "@/components/dashboard/RecentLists";
import { bookingStatusChartData, type OwnerDashboardData } from "@/lib/dashboard";
import { formatAmount } from "@/lib/payments";

/**
 * Owner dashboard (Stage 6): turf and booking statistics, earnings that only
 * count Stripe-confirmed payments, recent booking requests and shortcuts to
 * the management pages.
 */
export function OwnerPanel({ data }: { data: OwnerDashboardData }) {
  const { stats, recent } = data;

  return (
    <div className="space-y-6">
      <StatGrid className="lg:grid-cols-6">
        <StatCard label="Total turfs" value={stats.totalTurfs} />
        <StatCard
          label="Requests"
          value={stats.pendingRequests}
          hint="Waiting for review"
          dotClassName="bg-amber-400"
        />
        <StatCard
          label="Approved"
          value={stats.approvedBookings}
          dotClassName="bg-pitch-400"
        />
        <StatCard
          label="Completed"
          value={stats.completedBookings}
          dotClassName="bg-violet-400"
        />
        <StatCard label="Total bookings" value={stats.totalBookings} />
        <StatCard
          label="Earnings"
          value={formatAmount(stats.totalEarnings, "INR")}
          hint="Confirmed payments only"
          dotClassName="bg-pitch-400"
        />
      </StatGrid>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Section
          title="Recent booking requests"
          description="Newest first, across all of your turfs."
          action={
            <Link
              href="/dashboard/owner/bookings"
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              Manage
            </Link>
          }
        >
          <RecentBookingList
            bookings={recent.bookings}
            bookingsHref="/dashboard/owner/bookings"
            showPlayer
            emptyLabel="No booking requests yet. Publish hourly slots and players can start booking."
          />
        </Section>

        <Section
          title="Booking breakdown"
          description="Live counts across your turfs."
        >
          <BarChart
            data={bookingStatusChartData({
              pending: stats.pendingRequests,
              approved: stats.approvedBookings,
              completed: stats.completedBookings,
            })}
            emptyLabel="Your first booking request will appear here."
          />
        </Section>
      </div>
    </div>
  );
}

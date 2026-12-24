import Link from "next/link";
import { Section } from "@/components/dashboard/Section";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { BarChart } from "@/components/dashboard/Charts";
import { RecentBookingList } from "@/components/dashboard/RecentLists";
import { bookingStatusChartData, type PlayerDashboardData } from "@/lib/dashboard";
import { formatAmount } from "@/lib/payments";

/**
 * Player dashboard (Stage 6): booking statistics, payment statistics, the
 * recent bookings list and quick actions. Every number comes from the API.
 */
export function PlayerPanel({ data }: { data: PlayerDashboardData }) {
  const { stats, recent } = data;

  return (
    <div className="space-y-6">
      <StatGrid className="lg:grid-cols-5">
        <StatCard label="Total bookings" value={stats.totalBookings} />
        <StatCard
          label="Pending"
          value={stats.pendingBookings}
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
        <StatCard
          label="Amount paid"
          value={formatAmount(stats.totalAmountPaid, "INR")}
          hint="Confirmed payments only"
          dotClassName="bg-pitch-400"
        />
      </StatGrid>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Section
          title="Recent bookings"
          description="Your newest requests, first."
          action={
            <Link
              href="/dashboard/player/bookings"
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              View all
            </Link>
          }
        >
          <RecentBookingList
            bookings={recent.bookings}
            bookingsHref="/dashboard/player/bookings"
            emptyLabel="No bookings yet. Pick an open slot on a turf page to send your first request."
          />
        </Section>

        <Section
          title="Booking breakdown"
          description="Live counts from your bookings."
        >
          <BarChart
            data={bookingStatusChartData({
              pending: stats.pendingBookings,
              approved: stats.approvedBookings,
              completed: stats.completedBookings,
            })}
            emptyLabel="Your bookings will be charted here as soon as you make one."
          />
        </Section>
      </div>
    </div>
  );
}

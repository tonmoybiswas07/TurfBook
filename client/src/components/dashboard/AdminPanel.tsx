import Link from "next/link";
import { Section } from "@/components/dashboard/Section";
import { StatCard, StatGrid } from "@/components/dashboard/StatCard";
import { BarChart, DonutChart } from "@/components/dashboard/Charts";
import {
  RecentBookingList,
  RecentPaymentList,
  RecentUserList,
} from "@/components/dashboard/RecentLists";
import {
  ROLE_CHART_COLORS,
  bookingStatusChartData,
  type AdminDashboardData,
} from "@/lib/dashboard";
import { formatAmount } from "@/lib/payments";

/**
 * Admin dashboard (Stage 6): platform-wide user, turf, booking and revenue
 * statistics, two charts, the recent activity feeds and shortcuts — including
 * the user management table on its own page.
 */
export function AdminPanel({ data }: { data: AdminDashboardData }) {
  const { stats, recent } = data;
  const adminCount = stats.totalUsers - stats.totalPlayers - stats.totalOwners;

  return (
    <div className="space-y-6">
      <StatGrid className="lg:grid-cols-7">
        <StatCard label="Users" value={stats.totalUsers} />
        <StatCard
          label="Players"
          value={stats.totalPlayers}
          dotClassName="bg-emerald-400"
        />
        <StatCard
          label="Owners"
          value={stats.totalOwners}
          dotClassName="bg-sky-400"
        />
        <StatCard label="Turfs" value={stats.totalTurfs} />
        <StatCard label="Bookings" value={stats.totalBookings} />
        <StatCard
          label="Payments"
          value={stats.totalPayments}
          hint="Confirmed by Stripe"
          dotClassName="bg-pitch-400"
        />
        <StatCard
          label="Revenue"
          value={formatAmount(stats.totalRevenue, "INR")}
          hint="Confirmed payments only"
          dotClassName="bg-pitch-400"
        />
      </StatGrid>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          title="Accounts by role"
          description="Everyone registered on TurfBook."
        >
          <DonutChart
            centerLabel="Accounts"
            data={[
              {
                label: "Players",
                value: stats.totalPlayers,
                color: ROLE_CHART_COLORS.player,
              },
              {
                label: "Owners",
                value: stats.totalOwners,
                color: ROLE_CHART_COLORS.owner,
              },
              { label: "Admins", value: adminCount, color: ROLE_CHART_COLORS.admin },
            ]}
            emptyLabel="No accounts yet."
          />
        </Section>

        <Section
          title="Booking breakdown"
          description="Live counts across every turf."
        >
          <BarChart
            data={bookingStatusChartData({
              pending: stats.pendingBookings,
              approved: stats.approvedBookings,
              completed: stats.completedBookings,
            })}
            emptyLabel="Bookings will be charted here once players start booking."
          />
        </Section>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Section
          title="Recent users"
          action={
            <Link
              href="/dashboard/admin/users"
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              Manage
            </Link>
          }
        >
          <RecentUserList
            users={recent.users}
            emptyLabel="No accounts yet."
          />
        </Section>

        <Section
          title="Recent bookings"
          action={
            <Link
              href="/dashboard/admin/bookings"
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              View all
            </Link>
          }
        >
          <RecentBookingList
            bookings={recent.bookings}
            bookingsHref="/dashboard/admin/bookings"
            showPlayer
            emptyLabel="No bookings yet."
          />
        </Section>

        <Section
          title="Recent payments"
          action={
            <Link
              href="/dashboard/admin/payments"
              className="text-sm font-medium text-pitch-300 transition hover:text-pitch-200"
            >
              View all
            </Link>
          }
        >
          <RecentPaymentList
            payments={recent.payments}
            emptyLabel="No checkouts started yet."
          />
        </Section>
      </div>
    </div>
  );
}

import { requireSupabase } from '../config/supabase';
import type { Booking } from '../types/database';
import { getTodayDateString, toLocalDateString } from '../utils/format';

export interface DashboardSummary {
  todayBookings: Booking[];
  pendingBookings: Booking[];
  nextBooking: Booking | null;
  todayRevenue: number;
  monthRevenue: number;
  totalRevenue: number;
}

export const dashboardService = {
  async fetchSummary(): Promise<DashboardSummary> {
    const sb = requireSupabase();
    const today = getTodayDateString();
    const monthStart = `${today.slice(0, 7)}-01`;

    const now = new Date();
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}:00`;

    const [todayRes, pendingRes, upcomingRes, paidTxRes] = await Promise.all([
      sb
        .from('bookings')
        .select('*, transaction:transactions(*)')
        .eq('booking_date', today)
        .neq('status', 'rejected')
        .neq('status', 'cancelled')
        .order('start_time', { ascending: true }),
      sb
        .from('bookings')
        .select('*, transaction:transactions(*)')
        .eq('status', 'pending')
        .order('booking_date', { ascending: true })
        .order('start_time', { ascending: true }),
      sb
        .from('bookings')
        .select('*, transaction:transactions(*)')
        .in('status', ['confirmed', 'on_the_way', 'in_progress'])
        .gte('booking_date', today)
        .order('booking_date', { ascending: true })
        .order('start_time', { ascending: true })
        .limit(10),
      sb
        .from('transactions')
        .select('amount, paid_at, created_at')
        .eq('payment_status', 'paid'),
    ]);

    if (todayRes.error) throw new Error(todayRes.error.message);
    if (pendingRes.error) throw new Error(pendingRes.error.message);
    if (upcomingRes.error) throw new Error(upcomingRes.error.message);
    if (paidTxRes.error) throw new Error(paidTxRes.error.message);

    const upcomingList = (upcomingRes.data ?? []) as Booking[];
    const nextBooking =
      upcomingList.find((b) => {
        if (b.status === 'on_the_way' || b.status === 'in_progress') return true;
        if (b.booking_date > today) return true;
        return b.booking_date === today && b.end_time >= currentTime;
      }) ?? null;

    let todayRevenue = 0;
    let monthRevenue = 0;
    let totalRevenue = 0;

    for (const tx of paidTxRes.data ?? []) {
      const amount = Number(tx.amount) || 0;
      totalRevenue += amount;
      const dateRef = toLocalDateString(tx.paid_at || tx.created_at || '');
      if (dateRef === today) todayRevenue += amount;
      if (dateRef >= monthStart) monthRevenue += amount;
    }

    return {
      todayBookings: (todayRes.data ?? []) as Booking[],
      pendingBookings: (pendingRes.data ?? []) as Booking[],
      nextBooking,
      todayRevenue,
      monthRevenue,
      totalRevenue,
    };
  },
};

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  BellRing,
  CalendarCheck,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  MessageCircle,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { BookingStatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../hooks/useToast';
import type { BookingNotificationItem } from '../hooks/useRealtimeBookings';
import { dashboardService } from '../services/dashboardService';
import { orderAlertService } from '../services/orderAlertService';
import type { AppTab, Booking } from '../types/database';
import {
  buildWhatsappUrl,
  formatDateIndo,
  formatDateShortIndo,
  formatRupiah,
  formatTimeShort,
} from '../utils/format';

interface DashboardPageProps {
  refreshSignal: number;
  notifications: BookingNotificationItem[];
  bookingWebUrl: string;
  onNavigate: (tab: AppTab) => void;
  onSelectBooking: (booking: Booking) => void;
  onOpenNotifications: () => void;
}

export function DashboardPage({
  refreshSignal,
  notifications,
  bookingWebUrl,
  onNavigate,
  onSelectBooking,
  onOpenNotifications,
}: DashboardPageProps) {
  const { showToast } = useToast();
  const [batteryUnrestricted, setBatteryUnrestricted] = useState(true);
  const fetcher = useCallback(() => dashboardService.fetchSummary(), []);
  const { data, loading, error, refresh, silentRefresh } = useAsyncData(fetcher);

  useEffect(() => {
    void orderAlertService.isIgnoringBatteryOptimizations().then(setBatteryUnrestricted);
  }, []);

  useEffect(() => {
    if (refreshSignal > 0) {
      void silentRefresh();
    }
  }, [refreshSignal, silentRefresh]);

  if (loading && !data) {
    return <LoadingState message="Memuat ringkasan dashboard..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  const summary = data!;
  const unreadNotifs = notifications.filter((n) => !n.read);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-brown-900">Ringkasan Hari Ini</h2>
          <p className="text-xs text-brown-500">
            {formatDateIndo(new Date().toISOString().slice(0, 10))}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige-200 bg-white text-brown-700 active:bg-cream-200"
          aria-label="Muat ulang dashboard"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Peringatan Optimasi Baterai Latar Belakang */}
      {!batteryUnrestricted && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-beige-300 bg-beige-100 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BatteryCharging className="h-5 w-5 shrink-0 text-brown-700" />
            <p className="text-xs font-medium text-brown-900">
              Izinkan aplikasi berjalan tanpa batas baterai agar notifikasi suara orderan tetap
              masuk sebelum aplikasi dibuka.
            </p>
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={async () => {
              await orderAlertService.requestIgnoreBatteryOptimizations();
              setTimeout(() => {
                void orderAlertService
                  .isIgnoringBatteryOptimizations()
                  .then(setBatteryUnrestricted);
              }, 1500);
            }}
          >
            Izinkan
          </Button>
        </div>
      )}

      {/* Notifikasi Pesanan Baru (Realtime) */}
      {unreadNotifs.length > 0 && (
        <button
          type="button"
          onClick={onOpenNotifications}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-left shadow-soft"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-950">
                {unreadNotifs.length} Notifikasi Pesanan Baru
              </p>
              <p className="truncate text-xs text-amber-800">{unreadNotifs[0].title}</p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-amber-800" />
        </button>
      )}

      {/* Statistik Utama */}
      <div className="grid grid-cols-2 gap-3">
        <Card onClick={() => onNavigate('bookings')} className="space-y-1.5">
          <div className="flex items-center justify-between text-brown-500">
            <span className="text-xs font-semibold">Booking Hari Ini</span>
            <CalendarCheck className="h-4 w-4 text-brown-600" />
          </div>
          <p className="text-2xl font-bold text-brown-900">{summary.todayBookings.length}</p>
          <p className="text-[11px] text-brown-500">Sesi aktif terjadwal</p>
        </Card>

        <Card
          onClick={() => onNavigate('bookings')}
          tone={summary.pendingBookings.length > 0 ? 'beige' : 'white'}
          className="space-y-1.5"
        >
          <div className="flex items-center justify-between text-brown-600">
            <span className="text-xs font-semibold">Menunggu Konfirmasi</span>
            <Clock className="h-4 w-4 text-amber-700" />
          </div>
          <p className="text-2xl font-bold text-brown-900">{summary.pendingBookings.length}</p>
          <p className="text-[11px] text-brown-600">Perlu diterima / ditolak</p>
        </Card>
      </div>

      {/* Ringkasan Pendapatan */}
      <Card
        onClick={() => onNavigate('transactions')}
        className="border-brown-700 bg-brown-700 text-white active:bg-brown-800"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-beige-200">Total Pendapatan Lunas</span>
          <Wallet className="h-4 w-4 text-beige-200" />
        </div>
        <p className="mt-1.5 text-2xl font-bold">{formatRupiah(summary.totalRevenue)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-brown-600 pt-2.5 text-xs">
          <div>
            <p className="text-beige-300">Hari Ini</p>
            <p className="font-bold text-white">{formatRupiah(summary.todayRevenue)}</p>
          </div>
          <div>
            <p className="text-beige-300">Bulan Ini</p>
            <p className="font-bold text-white">{formatRupiah(summary.monthRevenue)}</p>
          </div>
        </div>
      </Card>

      {/* Tautan Website Booking Pelanggan */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-beige-100 text-brown-700">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-brown-900">Website Booking Pelanggan</p>
              <p className="truncate text-xs text-brown-500">
                {bookingWebUrl || 'Belum diatur (ketuk Atur untuk mengisi link web)'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          {bookingWebUrl ? (
            <>
              <a
                href={bookingWebUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brown-700 px-3 text-xs font-semibold text-white hover:bg-brown-800"
              >
                <ExternalLink className="h-4 w-4" />
                Buka Website
              </a>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(bookingWebUrl);
                    showToast('Link website booking disalin.', 'success');
                  } catch {
                    showToast(bookingWebUrl, 'info');
                  }
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-beige-300 bg-white px-3.5 text-xs font-semibold text-brown-800"
              >
                <Copy className="h-4 w-4" />
                Salin
              </button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => onNavigate('settings')}
            >
              Atur Link Website Booking
            </Button>
          )}
        </div>
      </Card>

      {/* Jadwal Berikutnya */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-brown-900">Jadwal Berikutnya</h3>
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="text-xs font-semibold text-brown-600 hover:underline"
          >
            Lihat Kalender
          </button>
        </div>

        {summary.nextBooking ? (
          <Card tone="cream" className="space-y-3 border-brown-400">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-brown-500">
                  {summary.nextBooking.booking_code}
                </span>
                <h4 className="text-base font-bold text-brown-900">
                  {summary.nextBooking.customer_name}
                </h4>
              </div>
              <BookingStatusBadge status={summary.nextBooking.status} />
            </div>

            <div className="rounded-xl bg-white p-3 text-sm">
              <p className="font-semibold text-brown-900">{summary.nextBooking.service_name}</p>
              <p className="mt-1 text-xs text-brown-600">
                {formatDateShortIndo(summary.nextBooking.booking_date)} •{' '}
                {formatTimeShort(summary.nextBooking.start_time)} -{' '}
                {formatTimeShort(summary.nextBooking.end_time)} (
                {summary.nextBooking.service_duration_minutes} mnt)
              </p>
              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-brown-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brown-500" />
                <span>{summary.nextBooking.customer_address}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={buildWhatsappUrl(summary.nextBooking.customer_whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                Hubungi WA
              </a>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onSelectBooking(summary.nextBooking!)}
              >
                Buka Detail
              </Button>
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={<Clock className="h-6 w-6" />}
            title="Tidak ada jadwal mendatang"
            description="Pesanan yang sudah dikonfirmasi akan tampil di sini sebagai jadwal berikutnya."
          />
        )}
      </section>

      {/* Daftar Pesanan Hari Ini */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-brown-900">
            Pesanan Hari Ini ({summary.todayBookings.length})
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="text-xs font-semibold text-brown-600 hover:underline"
          >
            Semua Pesanan
          </button>
        </div>

        {summary.todayBookings.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck className="h-6 w-6" />}
            title="Belum ada booking hari ini"
            description="Pesanan pelanggan untuk tanggal hari ini akan tampil secara berurutan di sini."
            action={
              <Button size="sm" onClick={() => onNavigate('bookings')}>
                Kelola Pesanan
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {summary.todayBookings.map((b) => (
              <Card key={b.id} onClick={() => onSelectBooking(b)} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brown-700">
                    {formatTimeShort(b.start_time)} - {formatTimeShort(b.end_time)}
                  </span>
                  <BookingStatusBadge status={b.status} />
                </div>
                <p className="font-bold text-brown-900">{b.customer_name}</p>
                <p className="text-xs text-brown-600">
                  {b.service_name} • {formatRupiah(b.service_price)}
                </p>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

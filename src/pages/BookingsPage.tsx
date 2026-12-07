import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { BookingCard } from '../components/bookings/BookingCard';
import { CreateBookingModal } from '../components/bookings/CreateBookingModal';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../hooks/useToast';
import { bookingService, type CreateBookingInput } from '../services/bookingService';
import { scheduleService } from '../services/scheduleService';
import { serviceCatalogService } from '../services/serviceCatalogService';
import { settingsService } from '../services/settingsService';
import type { Booking } from '../types/database';

type FilterTab = 'all' | 'pending' | 'active' | 'completed' | 'closed';

interface BookingsPageProps {
  refreshSignal: number;
  onSelectBooking: (booking: Booking) => void;
  onMutated: () => void;
}

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'Menunggu' },
  { id: 'active', label: 'Berjalan' },
  { id: 'completed', label: 'Selesai' },
  { id: 'closed', label: 'Batal/Tolak' },
];

export function BookingsPage({
  refreshSignal,
  onSelectBooking,
  onMutated,
}: BookingsPageProps) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const fetcher = useCallback(async () => {
    const [bookings, services, operatingHours, holidays, breakTimes, settings] =
      await Promise.all([
        bookingService.listBookings(),
        serviceCatalogService.listServices(),
        scheduleService.getOperatingHours(),
        scheduleService.getHolidays(),
        scheduleService.getBreakTimes(),
        settingsService.getBusinessSettings(),
      ]);

    return {
      bookings,
      services,
      operatingHours,
      holidays,
      breakTimes,
      bufferMinutes: settings?.booking_buffer_minutes ?? 30,
    };
  }, []);

  const { data, loading, error, refresh, silentRefresh } = useAsyncData(fetcher);

  useEffect(() => {
    if (refreshSignal > 0) {
      void silentRefresh();
    }
  }, [refreshSignal, silentRefresh]);

  const filteredBookings = useMemo(() => {
    const list = data?.bookings ?? [];
    const q = query.trim().toLowerCase();

    return list.filter((b) => {
      if (filter === 'pending' && b.status !== 'pending') return false;
      if (
        filter === 'active' &&
        !['confirmed', 'on_the_way', 'in_progress'].includes(b.status)
      ) {
        return false;
      }
      if (filter === 'completed' && b.status !== 'completed') return false;
      if (filter === 'closed' && !['rejected', 'cancelled'].includes(b.status)) return false;

      if (!q) return true;
      return (
        b.customer_name.toLowerCase().includes(q) ||
        b.booking_code.toLowerCase().includes(q) ||
        b.customer_address.toLowerCase().includes(q) ||
        b.service_name.toLowerCase().includes(q)
      );
    });
  }, [data?.bookings, filter, query]);

  const handleCreate = async (input: CreateBookingInput) => {
    await bookingService.createBooking(input);
    showToast('Pesanan berhasil disimpan.', 'success');
    await refresh();
    onMutated();
  };

  if (loading && !data) {
    return <LoadingState message="Memuat daftar pesanan..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-brown-900">Pesanan Pelanggan</h2>
          <p className="text-xs text-brown-500">
            Kelola konfirmasi, alamat, dan status layanan
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setCreateOpen(true)}
          icon={<Plus className="h-4 w-4" />}
        >
          Tambah
        </Button>
      </div>

      {/* Pencarian */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-brown-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama pelanggan, kode, atau alamat..."
          className="min-h-[48px] w-full rounded-2xl border border-beige-200 bg-white pl-11 pr-4 text-sm text-brown-900 placeholder:text-brown-400 focus:border-brown-600 focus:outline-none"
        />
      </div>

      {/* Filter Status */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'border-brown-700 bg-brown-700 text-white'
                  : 'border-beige-200 bg-white text-brown-700 hover:bg-cream-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {filteredBookings.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="Belum ada pesanan"
          description="Pesanan pelanggan dari database akan tampil di sini. Tekan Tambah untuk mencatat pesanan baru."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)} icon={<Plus className="h-4 w-4" />}>
              Tambah Pesanan
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onSelect={onSelectBooking}
            />
          ))}
        </div>
      )}

      {data && (
        <CreateBookingModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          services={data.services}
          operatingHours={data.operatingHours}
          holidays={data.holidays}
          breakTimes={data.breakTimes}
          bookings={data.bookings}
          bufferMinutes={data.bufferMinutes}
          onSubmit={handleCreate}
        />
      )}
    </div>
  );
}

import { CalendarOff, Clock, Coffee, ShieldCheck } from 'lucide-react';
import type { Booking, BreakTime, Holiday, OperatingHour } from '../../types/database';
import { formatDateIndo, formatTimeShort } from '../../utils/format';
import { BookingStatusBadge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';

interface DailyTimelineViewProps {
  selectedDate: string;
  bookings: Booking[];
  operatingHours: OperatingHour[];
  holidays: Holiday[];
  breakTimes: BreakTime[];
  bufferMinutes: number;
  onSelectBooking: (booking: Booking) => void;
}

export function DailyTimelineView({
  selectedDate,
  bookings,
  operatingHours,
  holidays,
  breakTimes,
  bufferMinutes,
  onSelectBooking,
}: DailyTimelineViewProps) {
  const [y, m, d] = selectedDate.split('-').map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();

  const op = operatingHours.find((o) => o.day_of_week === dow);
  const holiday = holidays.find((h) => h.holiday_date === selectedDate);

  const activeBreaks = breakTimes.filter((br) => {
    if (!br.is_active) return false;
    return br.is_recurring
      ? br.day_of_week === null || br.day_of_week === dow
      : br.specific_date === selectedDate;
  });

  const dayBookings = bookings
    .filter(
      (b) =>
        b.booking_date === selectedDate &&
        b.status !== 'rejected' &&
        b.status !== 'cancelled'
    )
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-brown-900">{formatDateIndo(selectedDate)}</h3>
          <p className="text-xs text-brown-500">
            {holiday
              ? `Libur: ${holiday.reason}`
              : op?.is_open
              ? `Operasional: ${formatTimeShort(op.open_time)} - ${formatTimeShort(
                  op.close_time
                )} • Jeda antar sesi ${bufferMinutes} mnt`
              : 'Tutup sesuai jam operasional'}
          </p>
        </div>
      </div>

      {holiday && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
          <CalendarOff className="h-5 w-5 shrink-0" />
          <span>
            <strong>Hari Libur:</strong> {holiday.reason}
          </span>
        </div>
      )}

      {activeBreaks.length > 0 && (
        <div className="space-y-2">
          {activeBreaks.map((br) => (
            <div
              key={br.id}
              className="flex items-center justify-between rounded-2xl border border-beige-300 bg-beige-100 px-3.5 py-2.5 text-sm text-brown-800"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <Coffee className="h-4 w-4 text-brown-600" />
                {br.title}
              </span>
              <span className="text-xs font-bold text-brown-700">
                {formatTimeShort(br.start_time)} - {formatTimeShort(br.end_time)}
              </span>
            </div>
          ))}
        </div>
      )}

      {dayBookings.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-6 w-6" />}
          title="Belum ada jadwal terapi"
          description="Tidak ada pesanan aktif pada tanggal ini."
        />
      ) : (
        <div className="space-y-2.5">
          {dayBookings.map((b) => (
            <Card key={b.id} onClick={() => onSelectBooking(b)} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-beige-100 px-2.5 py-1 text-xs font-bold text-brown-900">
                  <Clock className="h-3.5 w-3.5 text-brown-600" />
                  {formatTimeShort(b.start_time)} - {formatTimeShort(b.end_time)}
                </span>
                <BookingStatusBadge status={b.status} />
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-brown-900">{b.customer_name}</p>
                <span className="text-xs font-medium text-brown-500">{b.booking_code}</span>
              </div>
              <p className="text-sm text-brown-700">
                {b.service_name} ({b.service_duration_minutes} menit)
              </p>
              <p className="truncate text-xs text-brown-500">{b.customer_address}</p>
            </Card>
          ))}
          <div className="flex items-center gap-2 rounded-xl bg-cream-50 px-3 py-2 text-xs text-brown-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Pencegahan jadwal bentrok aktif otomatis (termasuk jeda perjalanan {bufferMinutes}{' '}
              menit).
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

import type {
  Booking,
  BreakTime,
  ConflictCheckResult,
  Holiday,
  OperatingHour,
} from '../types/database';
import { formatTimeShort, timeToMinutes } from './format';

export const ACTIVE_OCCUPYING_STATUSES = new Set([
  'confirmed',
  'on_the_way',
  'in_progress',
]);

export function checkLocalScheduleConflict(params: {
  bookingDate: string;
  startTime: string;
  endTime: string;
  excludeBookingId?: string;
  operatingHours: OperatingHour[];
  holidays: Holiday[];
  breakTimes: BreakTime[];
  bookings: Booking[];
  bufferMinutes: number;
}): ConflictCheckResult {
  const {
    bookingDate,
    startTime,
    endTime,
    excludeBookingId,
    operatingHours,
    holidays,
    breakTimes,
    bookings,
    bufferMinutes,
  } = params;

  const startMins = timeToMinutes(startTime);
  const endMins = timeToMinutes(endTime);

  if (endMins <= startMins) {
    return {
      conflict: true,
      reason: 'Jam selesai harus lebih akhir dari jam mulai.',
    };
  }

  // 1. Cek Hari Libur
  const holiday = holidays.find((h) => h.holiday_date === bookingDate);
  if (holiday) {
    return {
      conflict: true,
      reason: `Tanggal ini ditetapkan sebagai hari libur (${holiday.reason}).`,
    };
  }

  // 2. Cek Jam Operasional
  const [y, m, d] = bookingDate.split('-').map(Number);
  const dayOfWeek = new Date(y, (m || 1) - 1, d || 1).getDay();
  const op = operatingHours.find((o) => o.day_of_week === dayOfWeek);

  if (op) {
    if (!op.is_open) {
      return {
        conflict: true,
        reason: 'Usaha tutup pada hari tersebut sesuai pengaturan jam operasional.',
      };
    }

    const opStart = timeToMinutes(op.open_time);
    const opEnd = timeToMinutes(op.close_time);
    if (startMins < opStart || endMins > opEnd) {
      return {
        conflict: true,
        reason: `Di luar jam operasional (${formatTimeShort(op.open_time)} - ${formatTimeShort(
          op.close_time
        )}).`,
      };
    }
  }

  // 3. Cek Waktu Istirahat
  for (const br of breakTimes) {
    if (!br.is_active) continue;
    const matchesDate = br.is_recurring
      ? br.day_of_week === null || br.day_of_week === dayOfWeek
      : br.specific_date === bookingDate;
    if (!matchesDate) continue;

    const brStart = timeToMinutes(br.start_time);
    const brEnd = timeToMinutes(br.end_time);
    if (startMins < brEnd && endMins > brStart) {
      return {
        conflict: true,
        reason: `Bentrok dengan waktu istirahat "${br.title}" (${formatTimeShort(
          br.start_time
        )} - ${formatTimeShort(br.end_time)}).`,
      };
    }
  }

  // 4. Cek Jadwal Pesanan Aktif (Single-Therapist + Buffer Perjalanan)
  for (const existing of bookings) {
    if (existing.id === excludeBookingId) continue;
    if (existing.booking_date !== bookingDate) continue;
    if (!ACTIVE_OCCUPYING_STATUSES.has(existing.status)) continue;

    const exStart = timeToMinutes(existing.start_time);
    const exEnd = timeToMinutes(existing.end_time);

    if (startMins < exEnd + bufferMinutes && endMins + bufferMinutes > exStart) {
      return {
        conflict: true,
        reason: `Jadwal bentrok dengan pesanan ${existing.booking_code} (${
          existing.customer_name
        }, ${formatTimeShort(existing.start_time)} - ${formatTimeShort(
          existing.end_time
        )}, jeda ${bufferMinutes} menit).`,
      };
    }
  }

  return { conflict: false, reason: null };
}

export function getMonthDaysMatrix(year: number, monthIndex0: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex0, 1);
  const startOffset = firstDay.getDay(); // 0 = Minggu
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(monthIndex0 + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

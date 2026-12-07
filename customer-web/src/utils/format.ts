import type {
  BookingStatus,
  BreakTime,
  BusySlot,
  Holiday,
  OperatingHour,
} from '../types/booking';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatTimeShort(t: string): string {
  return t ? t.slice(0, 5) : '--:--';
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateIndo(dateStr: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function buildWhatsappUrl(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '#';
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('8')
    ? `62${digits}`
    : digits;
  const base = `https://wa.me/${normalized}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildOsmEmbedUrl(latitude: number, longitude: number): string {
  const delta = 0.004;
  const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${
    latitude + delta
  }`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox
  )}&layer=mapnik&marker=${latitude}%2C${longitude}`;
}

export const STATUS_LABEL: Record<BookingStatus, string> = {
  pending: 'Menunggu Konfirmasi Terapis',
  confirmed: 'Pesanan Dikonfirmasi',
  on_the_way: 'Terapis Menuju Lokasi Anda',
  in_progress: 'Sesi Terapi Sedang Berlangsung',
  completed: 'Sesi Selesai',
  rejected: 'Pesanan Ditolak',
  cancelled: 'Pesanan Dibatalkan',
};

export interface TimeSlotOption {
  time: string;
  available: boolean;
  reason?: string;
}

export function generateAvailableSlots(params: {
  bookingDate: string;
  durationMinutes: number;
  operatingHours: OperatingHour[];
  holidays: Holiday[];
  breakTimes: BreakTime[];
  busySlots: BusySlot[];
  bufferMinutes: number;
}): { closedReason: string | null; slots: TimeSlotOption[] } {
  const {
    bookingDate,
    durationMinutes,
    operatingHours,
    holidays,
    breakTimes,
    busySlots,
    bufferMinutes,
  } = params;

  const holiday = holidays.find((h) => h.holiday_date === bookingDate);
  if (holiday) {
    return {
      closedReason: `Layanan libur pada tanggal ini (${holiday.reason}).`,
      slots: [],
    };
  }

  const [y, m, d] = bookingDate.split('-').map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
  const op = operatingHours.find((o) => o.day_of_week === dow);

  if (op && !op.is_open) {
    return {
      closedReason: 'Layanan tutup pada hari ini sesuai jam operasional.',
      slots: [],
    };
  }

  const openMins = op ? timeToMinutes(op.open_time) : 8 * 60;
  const closeMins = op ? timeToMinutes(op.close_time) : 20 * 60;

  const today = getTodayDateString();
  const now = new Date();
  const currentMinsPlusGrace = now.getHours() * 60 + now.getMinutes() + 30;

  const dayBreaks = breakTimes.filter((br) =>
    br.is_recurring
      ? br.day_of_week === null || br.day_of_week === dow
      : br.specific_date === bookingDate
  );

  const slots: TimeSlotOption[] = [];

  for (let start = openMins; start + durationMinutes <= closeMins; start += 30) {
    const end = start + durationMinutes;
    const label = minutesToHHMM(start);

    if (bookingDate === today && start < currentMinsPlusGrace) {
      slots.push({ time: label, available: false, reason: 'Waktu sudah lewat' });
      continue;
    }

    let blockedReason: string | undefined;

    for (const br of dayBreaks) {
      const bStart = timeToMinutes(br.start_time);
      const bEnd = timeToMinutes(br.end_time);
      if (start < bEnd && end > bStart) {
        blockedReason = br.title;
        break;
      }
    }

    if (!blockedReason) {
      for (const busy of busySlots) {
        const exStart = timeToMinutes(busy.start_time);
        const exEnd = timeToMinutes(busy.end_time);
        if (start < exEnd + bufferMinutes && end + bufferMinutes > exStart) {
          blockedReason = 'Sudah terisi';
          break;
        }
      }
    }

    slots.push({
      time: label,
      available: !blockedReason,
      reason: blockedReason,
    });
  }

  return { closedReason: null, slots };
}

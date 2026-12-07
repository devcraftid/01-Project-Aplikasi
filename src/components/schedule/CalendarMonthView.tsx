import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Booking, Holiday } from '../../types/database';
import { getMonthDaysMatrix } from '../../utils/schedule';

interface CalendarMonthViewProps {
  year: number;
  monthIndex: number; // 0-11
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onChangeMonth: (year: number, monthIndex: number) => void;
  bookings: Booking[];
  holidays: Holiday[];
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function CalendarMonthView({
  year,
  monthIndex,
  selectedDate,
  onSelectDate,
  onChangeMonth,
  bookings,
  holidays,
}: CalendarMonthViewProps) {
  const cells = getMonthDaysMatrix(year, monthIndex);
  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthIndex, 1));

  const holidaySet = new Set(holidays.map((h) => h.holiday_date));
  const bookingCountByDate = new Map<string, number>();
  for (const b of bookings) {
    if (b.status === 'rejected' || b.status === 'cancelled') continue;
    bookingCountByDate.set(b.booking_date, (bookingCountByDate.get(b.booking_date) ?? 0) + 1);
  }

  const prevMonth = () => {
    if (monthIndex === 0) onChangeMonth(year - 1, 11);
    else onChangeMonth(year, monthIndex - 1);
  };

  const nextMonth = () => {
    if (monthIndex === 11) onChangeMonth(year + 1, 0);
    else onChangeMonth(year, monthIndex + 1);
  };

  return (
    <div className="rounded-2xl border border-beige-200 bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={prevMonth}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige-200 bg-cream-50 text-brown-700 active:bg-beige-100"
          aria-label="Bulan sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h3 className="text-base font-bold capitalize text-brown-900">{monthLabel}</h3>
        <button
          type="button"
          onClick={nextMonth}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-beige-200 bg-cream-50 text-brown-700 active:bg-beige-100"
          aria-label="Bulan berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-brown-500">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((dateStr, idx) => {
          if (!dateStr) {
            return <div key={`empty-${idx}`} className="h-11" />;
          }
          const dayNum = Number(dateStr.slice(8, 10));
          const isSelected = dateStr === selectedDate;
          const isHoliday = holidaySet.has(dateStr);
          const count = bookingCountByDate.get(dateStr) ?? 0;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              className={`flex h-11 flex-col items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                isSelected
                  ? 'bg-brown-700 text-white'
                  : isHoliday
                  ? 'bg-red-50 text-red-700 hover:bg-red-100'
                  : 'text-brown-900 hover:bg-cream-100'
              }`}
            >
              <span>{dayNum}</span>
              <div className="mt-0.5 flex items-center gap-0.5">
                {count > 0 && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-brown-600'
                    }`}
                  />
                )}
                {isHoliday && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-amber-200' : 'bg-red-500'
                    }`}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-center gap-4 border-t border-beige-100 pt-2.5 text-[11px] text-brown-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brown-600" /> Ada pesanan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" /> Hari libur
        </span>
      </div>
    </div>
  );
}

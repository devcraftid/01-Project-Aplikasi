import { useCallback, useEffect, useState } from 'react';
import { CalendarOff, Clock, Coffee } from 'lucide-react';
import { BreakTimeModal } from '../components/schedule/BreakTimeModal';
import { CalendarMonthView } from '../components/schedule/CalendarMonthView';
import { DailyTimelineView } from '../components/schedule/DailyTimelineView';
import { HolidayModal } from '../components/schedule/HolidayModal';
import { OperatingHoursSheet } from '../components/schedule/OperatingHoursSheet';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/LoadingState';
import { useAsyncData } from '../hooks/useAsyncData';
import { useToast } from '../hooks/useToast';
import { bookingService } from '../services/bookingService';
import { scheduleService } from '../services/scheduleService';
import { settingsService } from '../services/settingsService';
import type { Booking, OperatingHour } from '../types/database';
import { getTodayDateString } from '../utils/format';

interface SchedulePageProps {
  refreshSignal: number;
  onSelectBooking: (booking: Booking) => void;
}

export function SchedulePage({ refreshSignal, onSelectBooking }: SchedulePageProps) {
  const { showToast } = useToast();
  const today = getTodayDateString();
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<'monthly' | 'daily'>('monthly');
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [hoursOpen, setHoursOpen] = useState(false);
  const [holidaysOpen, setHolidaysOpen] = useState(false);
  const [breaksOpen, setBreaksOpen] = useState(false);

  const fetcher = useCallback(async () => {
    const [bookings, operatingHours, holidays, breakTimes, settings] = await Promise.all([
      bookingService.listBookings(),
      scheduleService.getOperatingHours(),
      scheduleService.getHolidays(),
      scheduleService.getBreakTimes(),
      settingsService.getBusinessSettings(),
    ]);

    return {
      bookings,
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

  const handleSaveHours = async (
    hours: Pick<OperatingHour, 'day_of_week' | 'is_open' | 'open_time' | 'close_time'>[]
  ) => {
    await scheduleService.saveOperatingHours(hours);
    showToast('Jam operasional diperbarui.', 'success');
    await refresh();
  };

  const handleAddHoliday = async (date: string, reason: string) => {
    await scheduleService.addHoliday(date, reason);
    showToast('Hari libur ditambahkan.', 'success');
    await refresh();
  };

  const handleDeleteHoliday = async (id: string) => {
    await scheduleService.deleteHoliday(id);
    showToast('Hari libur dihapus.', 'success');
    await refresh();
  };

  const handleAddBreak = async (input: {
    title: string;
    is_recurring: boolean;
    day_of_week: number | null;
    specific_date: string | null;
    start_time: string;
    end_time: string;
  }) => {
    await scheduleService.addBreakTime(input);
    showToast('Waktu istirahat ditambahkan.', 'success');
    await refresh();
  };

  const handleToggleBreak = async (id: string, isActive: boolean) => {
    await scheduleService.toggleBreakTime(id, isActive);
    await refresh();
  };

  const handleDeleteBreak = async (id: string) => {
    await scheduleService.deleteBreakTime(id);
    showToast('Waktu istirahat dihapus.', 'success');
    await refresh();
  };

  if (loading && !data) {
    return <LoadingState message="Memuat kalender dan jadwal..." />;
  }

  if (error && !data) {
    return <ErrorState message={error} onRetry={refresh} />;
  }

  const state = data!;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-brown-900">Jadwal Terapis</h2>
          <p className="text-xs text-brown-500">Kalender tunggal & pencegahan bentrok</p>
        </div>

        <div className="inline-flex rounded-2xl border border-beige-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('monthly')}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
              viewMode === 'monthly' ? 'bg-brown-700 text-white' : 'text-brown-700'
            }`}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
              viewMode === 'daily' ? 'bg-brown-700 text-white' : 'text-brown-700'
            }`}
          >
            Harian
          </button>
        </div>
      </div>

      {/* Tombol Pengaturan Jadwal */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setHoursOpen(true)}
          className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-beige-200 bg-white px-2 py-2 text-center shadow-soft active:bg-cream-200"
        >
          <Clock className="h-4 w-4 text-brown-700" />
          <span className="text-[11px] font-bold text-brown-800">Jam Buka</span>
        </button>

        <button
          type="button"
          onClick={() => setHolidaysOpen(true)}
          className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-beige-200 bg-white px-2 py-2 text-center shadow-soft active:bg-cream-200"
        >
          <CalendarOff className="h-4 w-4 text-red-600" />
          <span className="text-[11px] font-bold text-brown-800">Hari Libur</span>
        </button>

        <button
          type="button"
          onClick={() => setBreaksOpen(true)}
          className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-beige-200 bg-white px-2 py-2 text-center shadow-soft active:bg-cream-200"
        >
          <Coffee className="h-4 w-4 text-brown-700" />
          <span className="text-[11px] font-bold text-brown-800">Istirahat</span>
        </button>
      </div>

      {viewMode === 'monthly' ? (
        <CalendarMonthView
          year={calYear}
          monthIndex={calMonth}
          selectedDate={selectedDate}
          onSelectDate={(d) => setSelectedDate(d)}
          onChangeMonth={(y, m) => {
            setCalYear(y);
            setCalMonth(m);
          }}
          bookings={state.bookings}
          holidays={state.holidays}
        />
      ) : (
        <div className="rounded-2xl border border-beige-200 bg-white p-3.5 shadow-soft">
          <label className="mb-1.5 block text-xs font-bold text-brown-600">Pilih Tanggal</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-beige-300 bg-cream-50 px-3 text-sm font-semibold text-brown-900"
          />
        </div>
      )}

      <DailyTimelineView
        selectedDate={selectedDate}
        bookings={state.bookings}
        operatingHours={state.operatingHours}
        holidays={state.holidays}
        breakTimes={state.breakTimes}
        bufferMinutes={state.bufferMinutes}
        onSelectBooking={onSelectBooking}
      />

      <OperatingHoursSheet
        open={hoursOpen}
        onClose={() => setHoursOpen(false)}
        operatingHours={state.operatingHours}
        onSave={handleSaveHours}
      />

      <HolidayModal
        open={holidaysOpen}
        onClose={() => setHolidaysOpen(false)}
        holidays={state.holidays}
        onAdd={handleAddHoliday}
        onDelete={handleDeleteHoliday}
      />

      <BreakTimeModal
        open={breaksOpen}
        onClose={() => setBreaksOpen(false)}
        breakTimes={state.breakTimes}
        onAdd={handleAddBreak}
        onToggle={handleToggleBreak}
        onDelete={handleDeleteBreak}
      />
    </div>
  );
}

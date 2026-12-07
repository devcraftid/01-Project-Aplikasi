import { requireSupabase } from '../config/supabase';
import type { BreakTime, Holiday, OperatingHour } from '../types/database';
import { toTimeWithSeconds } from '../utils/format';

export const scheduleService = {
  async getOperatingHours(): Promise<OperatingHour[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('operating_hours')
      .select('*')
      .order('day_of_week', { ascending: true });

    if (error) throw new Error(`Gagal memuat jam operasional: ${error.message}`);
    return (data ?? []) as OperatingHour[];
  },

  async saveOperatingHours(
    hours: Pick<OperatingHour, 'day_of_week' | 'is_open' | 'open_time' | 'close_time'>[]
  ): Promise<OperatingHour[]> {
    const sb = requireSupabase();
    const payload = hours.map((h) => ({
      day_of_week: h.day_of_week,
      is_open: h.is_open,
      open_time: toTimeWithSeconds(h.open_time),
      close_time: toTimeWithSeconds(h.close_time),
    }));

    const { data, error } = await sb
      .from('operating_hours')
      .upsert(payload, { onConflict: 'day_of_week' })
      .select()
      .order('day_of_week', { ascending: true });

    if (error) throw new Error(`Gagal menyimpan jam operasional: ${error.message}`);
    return (data ?? []) as OperatingHour[];
  },

  async getHolidays(): Promise<Holiday[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('holidays')
      .select('*')
      .order('holiday_date', { ascending: true });

    if (error) throw new Error(`Gagal memuat hari libur: ${error.message}`);
    return (data ?? []) as Holiday[];
  },

  async addHoliday(holidayDate: string, reason: string): Promise<Holiday> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('holidays')
      .insert({
        holiday_date: holidayDate,
        reason: reason.trim() || 'Hari Libur',
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error('Tanggal tersebut sudah terdaftar sebagai hari libur.');
      }
      throw new Error(`Gagal menambah hari libur: ${error.message}`);
    }
    return data as Holiday;
  },

  async deleteHoliday(id: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('holidays').delete().eq('id', id);
    if (error) throw new Error(`Gagal menghapus hari libur: ${error.message}`);
  },

  async getBreakTimes(): Promise<BreakTime[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('break_times')
      .select('*')
      .order('is_recurring', { ascending: false })
      .order('start_time', { ascending: true });

    if (error) throw new Error(`Gagal memuat waktu istirahat: ${error.message}`);
    return (data ?? []) as BreakTime[];
  },

  async addBreakTime(input: {
    title: string;
    is_recurring: boolean;
    day_of_week: number | null;
    specific_date: string | null;
    start_time: string;
    end_time: string;
  }): Promise<BreakTime> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('break_times')
      .insert({
        title: input.title.trim() || 'Waktu Istirahat',
        is_recurring: input.is_recurring,
        day_of_week: input.is_recurring ? input.day_of_week : null,
        specific_date: input.is_recurring ? null : input.specific_date,
        start_time: toTimeWithSeconds(input.start_time),
        end_time: toTimeWithSeconds(input.end_time),
        is_active: true,
      })
      .select()
      .single();

    if (error) throw new Error(`Gagal menambah waktu istirahat: ${error.message}`);
    return data as BreakTime;
  },

  async toggleBreakTime(id: string, isActive: boolean): Promise<BreakTime> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('break_times')
      .update({ is_active: isActive })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`Gagal mengubah status waktu istirahat: ${error.message}`);
    return data as BreakTime;
  },

  async deleteBreakTime(id: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('break_times').delete().eq('id', id);
    if (error) throw new Error(`Gagal menghapus waktu istirahat: ${error.message}`);
  },
};

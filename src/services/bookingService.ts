import { requireSupabase } from '../config/supabase';
import type {
  Booking,
  BookingStatus,
  ConflictCheckResult,
  PaymentMethod,
} from '../types/database';
import { addMinutesToTime, generateBookingCode, toTimeWithSeconds } from '../utils/format';

export interface CreateBookingInput {
  customer_name: string;
  customer_whatsapp: string;
  customer_address: string;
  customer_notes: string;
  customer_latitude?: number | null;
  customer_longitude?: number | null;
  service_id: string | null;
  service_name: string;
  service_price: number;
  service_duration_minutes: number;
  booking_date: string;
  start_time: string;
  status: 'pending' | 'confirmed';
  payment_method: PaymentMethod;
}

export const bookingService = {
  async listBookings(): Promise<Booking[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('bookings')
      .select('*, transaction:transactions(*)')
      .order('booking_date', { ascending: false })
      .order('start_time', { ascending: false });

    if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
    return (data ?? []) as Booking[];
  },

  async checkConflict(
    bookingDate: string,
    startTime: string,
    endTime: string,
    excludeBookingId?: string
  ): Promise<ConflictCheckResult> {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('check_booking_conflict', {
      p_booking_date: bookingDate,
      p_start_time: toTimeWithSeconds(startTime),
      p_end_time: toTimeWithSeconds(endTime),
      p_exclude_booking_id: excludeBookingId ?? null,
    });

    if (error) throw new Error(`Gagal memeriksa jadwal: ${error.message}`);
    return (data as ConflictCheckResult) ?? { conflict: false, reason: null };
  },

  async createBooking(input: CreateBookingInput): Promise<Booking> {
    const sb = requireSupabase();
    const startWithSec = toTimeWithSeconds(input.start_time);
    const endWithSec = addMinutesToTime(input.start_time, input.service_duration_minutes);

    if (input.status === 'confirmed') {
      const conflict = await this.checkConflict(input.booking_date, startWithSec, endWithSec);
      if (conflict.conflict) {
        throw new Error(conflict.reason || 'Jadwal bentrok dengan jadwal lain.');
      }
    }

    const { data, error } = await sb
      .from('bookings')
      .insert({
        booking_code: generateBookingCode(),
        customer_name: input.customer_name.trim(),
        customer_whatsapp: input.customer_whatsapp.trim(),
        customer_address: input.customer_address.trim(),
        customer_notes: input.customer_notes.trim(),
        customer_latitude: input.customer_latitude ?? null,
        customer_longitude: input.customer_longitude ?? null,
        service_id: input.service_id,
        service_name: input.service_name,
        service_price: input.service_price,
        service_duration_minutes: input.service_duration_minutes,
        booking_date: input.booking_date,
        start_time: startWithSec,
        end_time: endWithSec,
        status: input.status,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    const created = data as Booking;

    // Buat catatan transaksi terkait pesanan
    const { error: txErr } = await sb.from('transactions').insert({
      booking_id: created.id,
      amount: created.service_price,
      payment_method: input.payment_method,
      payment_status: 'pending',
      notes: `Pembayaran ${created.service_name} (${created.booking_code})`,
    });

    if (txErr) {
      throw new Error(`Pesanan dibuat, namun gagal membuat transaksi: ${txErr.message}`);
    }

    const { data: fullBooking } = await sb
      .from('bookings')
      .select('*, transaction:transactions(*)')
      .eq('id', created.id)
      .single();

    return (fullBooking as Booking) ?? created;
  },

  async acceptBooking(booking: Booking): Promise<Booking> {
    const sb = requireSupabase();
    const conflict = await this.checkConflict(
      booking.booking_date,
      booking.start_time,
      booking.end_time,
      booking.id
    );
    if (conflict.conflict) {
      throw new Error(conflict.reason || 'Jadwal bentrok dan tidak dapat dikonfirmasi.');
    }

    const { data, error } = await sb
      .from('bookings')
      .update({ status: 'confirmed', rejection_reason: null })
      .eq('id', booking.id)
      .select('*, transaction:transactions(*)')
      .single();

    if (error) throw new Error(error.message);

    // Pastikan transaksi ada jika pesanan berasal dari luar admin
    if (!booking.transaction) {
      await sb.from('transactions').upsert(
        {
          booking_id: booking.id,
          amount: booking.service_price,
          payment_method: 'cash',
          payment_status: 'pending',
          notes: `Pembayaran ${booking.service_name} (${booking.booking_code})`,
        },
        { onConflict: 'booking_id' }
      );
    }

    return data as Booking;
  },

  async rejectBooking(bookingId: string, reason: string): Promise<Booking> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('bookings')
      .update({
        status: 'rejected',
        rejection_reason: reason.trim() || 'Jadwal tidak tersedia',
      })
      .eq('id', bookingId)
      .select('*, transaction:transactions(*)')
      .single();

    if (error) throw new Error(`Gagal menolak pesanan: ${error.message}`);
    return data as Booking;
  },

  async updateStatus(bookingId: string, status: BookingStatus): Promise<Booking> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('bookings')
      .update({ status })
      .eq('id', bookingId)
      .select('*, transaction:transactions(*)')
      .single();

    if (error) throw new Error(error.message);
    return data as Booking;
  },

  async updateBooking(
    bookingId: string,
    input: {
      customer_name: string;
      customer_whatsapp: string;
      customer_address: string;
      customer_notes: string;
      customer_latitude?: number | null;
      customer_longitude?: number | null;
      service_id: string | null;
      service_name: string;
      service_price: number;
      service_duration_minutes: number;
      booking_date: string;
      start_time: string;
      status: BookingStatus;
      payment_method: PaymentMethod;
    }
  ): Promise<Booking> {
    const sb = requireSupabase();
    const startWithSec = toTimeWithSeconds(input.start_time);
    const endWithSec = addMinutesToTime(input.start_time, input.service_duration_minutes);

    if (['confirmed', 'on_the_way', 'in_progress'].includes(input.status)) {
      const conflict = await this.checkConflict(
        input.booking_date,
        startWithSec,
        endWithSec,
        bookingId
      );
      if (conflict.conflict) {
        throw new Error(conflict.reason || 'Jadwal bentrok dengan jadwal lain.');
      }
    }

    const { data, error } = await sb
      .from('bookings')
      .update({
        customer_name: input.customer_name.trim(),
        customer_whatsapp: input.customer_whatsapp.trim(),
        customer_address: input.customer_address.trim(),
        customer_notes: input.customer_notes.trim(),
        customer_latitude: input.customer_latitude ?? null,
        customer_longitude: input.customer_longitude ?? null,
        service_id: input.service_id,
        service_name: input.service_name,
        service_price: input.service_price,
        service_duration_minutes: input.service_duration_minutes,
        booking_date: input.booking_date,
        start_time: startWithSec,
        end_time: endWithSec,
        status: input.status,
      })
      .eq('id', bookingId)
      .select('*, transaction:transactions(*)')
      .single();

    if (error) throw new Error(`Gagal memperbarui pesanan: ${error.message}`);

    const updated = data as Booking;
    if (updated.transaction) {
      await sb
        .from('transactions')
        .update({
          amount: updated.service_price,
          payment_method: input.payment_method,
        })
        .eq('id', updated.transaction.id);
    }

    return updated;
  },

  async deleteBooking(bookingId: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('bookings').delete().eq('id', bookingId);
    if (error) throw new Error(`Gagal menghapus pesanan: ${error.message}`);
  },
};

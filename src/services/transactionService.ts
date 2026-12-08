import { requireSupabase } from '../config/supabase';
import type { PaymentMethod, PaymentStatus, Transaction } from '../types/database';

export const transactionService = {
  async listTransactions(): Promise<Transaction[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('transactions')
      .select(
        '*, booking:bookings(id, booking_code, customer_name, service_name, booking_date, start_time, status)'
      )
      .order('created_at', { ascending: false });

    if (error) throw new Error(`Gagal memuat riwayat transaksi: ${error.message}`);
    return (data ?? []) as Transaction[];
  },

  async updateTransaction(
    id: string,
    payload: {
      amount: number;
      payment_method: PaymentMethod;
      payment_status: PaymentStatus;
      notes: string;
      existing_paid_at?: string | null;
    }
  ): Promise<Transaction> {
    const sb = requireSupabase();
    const paid_at =
      payload.payment_status === 'paid'
        ? payload.existing_paid_at || new Date().toISOString()
        : null;

    const { data, error } = await sb
      .from('transactions')
      .update({
        amount: payload.amount,
        payment_method: payload.payment_method,
        payment_status: payload.payment_status,
        paid_at,
        notes: payload.notes.trim(),
      })
      .eq('id', id)
      .select(
        '*, booking:bookings(id, booking_code, customer_name, service_name, booking_date, start_time, status)'
      )
      .single();

    if (error) throw new Error(`Gagal memperbarui pembayaran: ${error.message}`);
    return data as Transaction;
  },

  async createStandaloneTransaction(payload: {
    amount: number;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    notes: string;
  }): Promise<Transaction> {
    const sb = requireSupabase();
    const paid_at = payload.payment_status === 'paid' ? new Date().toISOString() : null;

    const { data, error } = await sb
      .from('transactions')
      .insert({
        booking_id: null,
        amount: payload.amount,
        payment_method: payload.payment_method,
        payment_status: payload.payment_status,
        paid_at,
        notes: payload.notes.trim(),
      })
      .select(
        '*, booking:bookings(id, booking_code, customer_name, service_name, booking_date, start_time, status)'
      )
      .single();

    if (error) throw new Error(`Gagal mencatat transaksi: ${error.message}`);
    return data as Transaction;
  },

  async deleteTransaction(id: string): Promise<void> {
    const sb = requireSupabase();
    const { error } = await sb.from('transactions').delete().eq('id', id);
    if (error) throw new Error(`Gagal menghapus transaksi: ${error.message}`);
  },
};

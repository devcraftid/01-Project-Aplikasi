import React, { useState } from 'react';
import { CheckCircle2, Clock, Loader2, Search, XCircle } from 'lucide-react';
import { customerBookingService } from '../services/customerBookingService';
import type { TrackedBookingResult } from '../types/booking';
import {
  formatDateIndo,
  formatRupiah,
  formatTimeShort,
  STATUS_LABEL,
} from '../utils/format';

interface TrackBookingPanelProps {
  initialCode?: string;
}

export function TrackBookingPanel({ initialCode = '' }: TrackBookingPanelProps) {
  const [code, setCode] = useState(initialCode);
  const [whatsapp, setWhatsapp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedBookingResult | null>(null);
  const [searched, setSearched] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !whatsapp.trim()) {
      setError('Masukkan kode booking dan nomor WhatsApp Anda.');
      return;
    }

    setLoading(true);
    setError(null);
    setSearched(false);
    try {
      const data = await customerBookingService.trackBooking(code, whatsapp);
      setResult(data);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melacak pesanan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft">
        <h2 className="text-lg font-bold text-brown-900">Lacak Status Pesanan</h2>
        <p className="mt-0.5 text-xs text-brown-500">
          Masukkan kode booking dan nomor WhatsApp yang digunakan saat memesan.
        </p>

        <form onSubmit={handleTrack} className="mt-4 space-y-3.5">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brown-800">
              Kode Booking
            </label>
            <input
              type="text"
              placeholder="Contoh: HC-261207-AB12"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="min-h-[48px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm font-semibold text-brown-900 focus:border-brown-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-brown-800">
              Nomor WhatsApp
            </label>
            <input
              type="tel"
              placeholder="0812xxxxxxxx"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="min-h-[48px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brown-700 px-5 text-sm font-semibold text-white hover:bg-brown-800 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Cek Status
          </button>
        </form>
      </div>

      {searched && !result && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-center text-sm text-amber-900">
          Pesanan tidak ditemukan. Pastikan kode booking dan nomor WhatsApp sesuai.
        </div>
      )}

      {result && (
        <div className="rounded-3xl border border-beige-200 bg-white p-5 shadow-card space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-brown-500">{result.booking_code}</span>
              <h3 className="text-base font-bold text-brown-900">{result.customer_name}</h3>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                result.status === 'rejected' || result.status === 'cancelled'
                  ? 'bg-red-100 text-red-800'
                  : result.status === 'completed' || result.status === 'confirmed'
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {result.status === 'rejected' || result.status === 'cancelled' ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : result.status === 'pending' ? (
                <Clock className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {STATUS_LABEL[result.status]}
            </span>
          </div>

          <div className="space-y-1.5 rounded-2xl bg-cream-100 p-3.5 text-sm">
            <p className="font-bold text-brown-900">{result.service_name}</p>
            <p className="text-xs text-brown-600">
              {formatDateIndo(result.booking_date)} • {formatTimeShort(result.start_time)} -{' '}
              {formatTimeShort(result.end_time)} ({result.service_duration_minutes} mnt)
            </p>
            <p className="text-sm font-bold text-brown-800">
              {formatRupiah(result.service_price)} •{' '}
              <span className="font-medium">
                {result.payment_method === 'transfer' ? 'Transfer Bank' : 'Tunai'} (
                {result.payment_status === 'paid' ? 'Lunas' : 'Belum Lunas'})
              </span>
            </p>
          </div>

          {result.rejection_reason && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <strong>Keterangan:</strong> {result.rejection_reason}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

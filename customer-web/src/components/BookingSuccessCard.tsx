import { CheckCircle2, Clock, Copy, MessageCircle, Search } from 'lucide-react';
import { useState } from 'react';
import type { BusinessProfile, SubmittedBookingResult } from '../types/booking';
import {
  buildWhatsappUrl,
  formatDateIndo,
  formatRupiah,
  formatTimeShort,
} from '../utils/format';

interface BookingSuccessCardProps {
  result: SubmittedBookingResult;
  business: BusinessProfile | null;
  onTrack: (code: string) => void;
  onBookAnother: () => void;
}

export function BookingSuccessCard({
  result,
  business,
  onTrack,
  onBookAnother,
}: BookingSuccessCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.booking_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const waText = `Halo ${business?.business_name || 'HomeCare Massage'}, saya baru saja memesan layanan ${
    result.service_name
  } dengan kode booking ${result.booking_code} untuk tanggal ${formatDateIndo(
    result.booking_date
  )} pukul ${formatTimeShort(result.start_time)}.`;

  return (
    <div className="rounded-3xl border border-beige-200 bg-white p-6 shadow-card space-y-5">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="mt-3 text-xl font-bold text-brown-900">Pesanan Terkirim!</h2>
        <p className="mt-1 text-sm text-brown-600">
          Pesanan Anda sedang menunggu konfirmasi dari terapis. Simpan kode booking di bawah ini:
        </p>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-beige-300 bg-cream-100 px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-brown-500">Kode Booking</p>
          <p className="text-lg font-bold tracking-wide text-brown-900">{result.booking_code}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-xl border border-beige-300 bg-white px-3 py-2 text-xs font-semibold text-brown-800 hover:bg-cream-50"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? 'Tersalin' : 'Salin'}
        </button>
      </div>

      <div className="space-y-2 rounded-2xl border border-beige-200 bg-cream-50 p-4 text-sm">
        <div className="flex justify-between gap-2">
          <span className="text-brown-500">Layanan</span>
          <span className="font-bold text-brown-900">{result.service_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-brown-500">Tanggal</span>
          <span className="font-semibold text-brown-900">
            {formatDateIndo(result.booking_date)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-brown-500">Jam</span>
          <span className="inline-flex items-center gap-1 font-semibold text-brown-900">
            <Clock className="h-4 w-4 text-brown-500" />
            {formatTimeShort(result.start_time)} - {formatTimeShort(result.end_time)}
          </span>
        </div>
        <div className="flex justify-between gap-2 border-t border-beige-200 pt-2">
          <span className="font-semibold text-brown-700">Estimasi Biaya</span>
          <span className="font-bold text-brown-900">{formatRupiah(result.service_price)}</span>
        </div>
      </div>

      <div className="space-y-2.5">
        {business?.whatsapp_number && (
          <a
            href={buildWhatsappUrl(business.whatsapp_number, waText)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <MessageCircle className="h-4 w-4" />
            Konfirmasi via WhatsApp Terapis
          </a>
        )}

        <button
          type="button"
          onClick={() => onTrack(result.booking_code)}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brown-700 px-5 text-sm font-semibold text-white hover:bg-brown-800"
        >
          <Search className="h-4 w-4" />
          Cek Status Pesanan
        </button>

        <button
          type="button"
          onClick={onBookAnother}
          className="flex min-h-[46px] w-full items-center justify-center rounded-2xl border border-beige-300 bg-white px-5 text-sm font-semibold text-brown-800 hover:bg-cream-50"
        >
          Buat Pesanan Baru
        </button>
      </div>
    </div>
  );
}

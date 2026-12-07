import { useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  MapPin,
  Phone,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type { Booking } from '../../types/database';
import {
  formatDateIndo,
  formatRupiah,
  formatTimeShort,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Input';

interface IncomingOrderModalProps {
  booking: Booking | null;
  onAccept: (booking: Booking) => Promise<void>;
  onReject: (bookingId: string, reason: string) => Promise<void>;
  onMute: () => void;
  onDismiss: () => void;
}

export function IncomingOrderModal({
  booking,
  onAccept,
  onReject,
  onMute,
  onDismiss,
}: IncomingOrderModalProps) {
  const [busy, setBusy] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleAccept = async () => {
    onMute();
    setBusy(true);
    setError(null);
    try {
      await onAccept(booking);
      setRejectMode(false);
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menerima pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    onMute();
    setBusy(true);
    setError(null);
    try {
      await onReject(booking.id, reason);
      setRejectMode(false);
      setReason('');
      onDismiss();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak pesanan.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-brown-900/70 p-3 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-beige-300 bg-cream-100 shadow-2xl">
        {/* Banner Header ala Gojek */}
        <div className="flex items-center justify-between bg-brown-800 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow">
              <BellRing className="h-6 w-6 animate-bounce" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Orderan Masuk!
              </p>
              <h2 className="text-lg font-bold leading-tight">{booking.customer_name}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onMute();
              onDismiss();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            aria-label="Tutup popup orderan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 p-5">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-beige-200 bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-brown-500">{booking.booking_code}</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                {formatRupiah(booking.service_price)}
              </span>
            </div>

            <p className="text-base font-bold text-brown-900">{booking.service_name}</p>

            <div className="flex items-center gap-2 text-xs font-semibold text-brown-700">
              <Clock className="h-4 w-4 text-brown-500" />
              <span>
                {formatDateIndo(booking.booking_date, false)} • {formatTimeShort(booking.start_time)}{' '}
                - {formatTimeShort(booking.end_time)} ({booking.service_duration_minutes} mnt)
              </span>
            </div>

            <div className="flex items-start gap-2 text-xs text-brown-600">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brown-500" />
              <span>{booking.customer_address}</span>
            </div>

            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <Phone className="h-3.5 w-3.5" />
              <span>{booking.customer_whatsapp}</span>
            </div>

            {booking.customer_notes && (
              <p className="rounded-xl bg-cream-100 p-2.5 text-xs text-brown-700">
                <strong>Catatan:</strong> {booking.customer_notes}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onMute}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-beige-300 bg-white py-2 text-xs font-semibold text-brown-700 hover:bg-cream-50"
          >
            <VolumeX className="h-4 w-4" />
            Hentikan Suara Notifikasi
          </button>

          {!rejectMode ? (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Button
                variant="outline"
                onClick={() => {
                  onMute();
                  setRejectMode(true);
                }}
                disabled={busy}
                className="border-red-200 text-red-700 hover:bg-red-50"
                icon={<XCircle className="h-4 w-4" />}
              >
                Tolak
              </Button>
              <Button
                variant="success"
                onClick={handleAccept}
                loading={busy}
                icon={<Check className="h-4 w-4" />}
              >
                Terima
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-2xl border border-red-200 bg-white p-3.5">
              <Textarea
                label="Alasan Penolakan"
                rows={2}
                placeholder="Contoh: Jadwal sedang penuh"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setRejectMode(false)}
                  disabled={busy}
                >
                  Batal
                </Button>
                <Button variant="danger" size="sm" onClick={handleReject} loading={busy}>
                  Konfirmasi Tolak
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

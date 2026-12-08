import { useState } from 'react';
import {
  Check,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Trash2,
  User,
  Wallet,
  XCircle,
} from 'lucide-react';
import type { Booking, BookingStatus } from '../../types/database';
import {
  buildMapsUrl,
  buildOsmEmbedUrl,
  buildWhatsappUrl,
  formatDateIndo,
  formatRupiah,
  formatTimeShort,
  PAYMENT_METHOD_LABEL,
} from '../../utils/format';
import { BookingStatusBadge, PaymentStatusBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface BookingDetailModalProps {
  booking: Booking | null;
  onClose: () => void;
  onAccept: (booking: Booking) => Promise<void>;
  onReject: (bookingId: string, reason: string) => Promise<void>;
  onChangeStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
  onDelete?: (bookingId: string) => Promise<void>;
  onMarkPaid?: (booking: Booking) => Promise<void>;
  onOpenPayment?: (booking: Booking) => void;
}

export function BookingDetailModal({
  booking,
  onClose,
  onAccept,
  onReject,
  onChangeStatus,
  onDelete,
  onMarkPaid,
  onOpenPayment,
}: BookingDetailModalProps) {
  const [busy, setBusy] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  if (!booking) return null;

  const hasGps =
    typeof booking.customer_latitude === 'number' &&
    typeof booking.customer_longitude === 'number';

  const waMessage = `Halo ${booking.customer_name}, kami dari HomeCare Massage mengonfirmasi pesanan ${booking.booking_code} (${booking.service_name}) pada ${formatDateIndo(
    booking.booking_date,
    false
  )} pukul ${formatTimeShort(booking.start_time)}.`;

  const handleAccept = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await onAccept(booking);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menerima pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await onReject(booking.id, rejectReason);
      setRejectMode(false);
      setRejectReason('');
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menolak pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatus = async (status: BookingStatus) => {
    setBusy(true);
    setLocalError(null);
    try {
      await onChangeStatus(booking.id, status);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setBusy(true);
    setLocalError(null);
    try {
      await onDelete(booking.id);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menghapus pesanan.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!onMarkPaid) return;
    setBusy(true);
    setLocalError(null);
    try {
      await onMarkPaid(booking);
      onClose();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Gagal menandai lunas.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={Boolean(booking)}
      onClose={() => {
        setRejectMode(false);
        setConfirmDelete(false);
        setLocalError(null);
        onClose();
      }}
      title={`Detail Pesanan ${booking.booking_code}`}
      subtitle={formatDateIndo(booking.booking_date)}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-beige-200 bg-white p-3.5">
          <div>
            <p className="text-xs text-brown-500">Status Layanan</p>
            <div className="mt-1">
              <BookingStatusBadge status={booking.status} />
            </div>
          </div>
          {booking.transaction && (
            <div className="text-right">
              <p className="text-xs text-brown-500">
                Pembayaran ({PAYMENT_METHOD_LABEL[booking.transaction.payment_method]})
              </p>
              <div className="mt-1">
                <PaymentStatusBadge status={booking.transaction.payment_status} />
              </div>
            </div>
          )}
        </div>

        {localError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
            {localError}
          </div>
        )}

        {/* Info Pelanggan */}
        <div className="space-y-3 rounded-2xl border border-beige-200 bg-white p-4">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-brown-600" />
            <div>
              <p className="text-xs text-brown-500">Pelanggan</p>
              <p className="text-base font-bold text-brown-900">{booking.customer_name}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-beige-100 pt-3">
            <div className="flex items-center gap-2.5">
              <Phone className="h-5 w-5 text-brown-600" />
              <div>
                <p className="text-xs text-brown-500">Nomor WhatsApp</p>
                <p className="text-sm font-semibold text-brown-900">{booking.customer_whatsapp}</p>
              </div>
            </div>
            <a
              href={buildWhatsappUrl(booking.customer_whatsapp, waMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" />
              Chat WA
            </a>
          </div>

          <div className="space-y-2.5 border-t border-beige-100 pt-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brown-600" />
                <div>
                  <p className="text-xs text-brown-500">Alamat & Lokasi Pelanggan</p>
                  <p className="text-sm text-brown-900">{booking.customer_address}</p>
                  {hasGps && (
                    <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                      GPS: {booking.customer_latitude!.toFixed(5)},{' '}
                      {booking.customer_longitude!.toFixed(5)}
                    </p>
                  )}
                </div>
              </div>
              <a
                href={buildMapsUrl(
                  booking.customer_address,
                  booking.customer_latitude,
                  booking.customer_longitude
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl border border-beige-300 bg-cream-100 px-3 text-xs font-semibold text-brown-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {hasGps ? 'Rute GPS' : 'Maps'}
              </a>
            </div>

            {hasGps && (
              <div className="overflow-hidden rounded-2xl border border-beige-200 bg-cream-50">
                <iframe
                  title="Peta Lokasi Pelanggan"
                  src={buildOsmEmbedUrl(
                    booking.customer_latitude!,
                    booking.customer_longitude!
                  )}
                  className="h-44 w-full border-0"
                  loading="lazy"
                />
              </div>
            )}
          </div>

          {booking.customer_notes && (
            <div className="rounded-xl bg-cream-100 p-3 text-sm text-brown-700">
              <span className="font-semibold">Catatan/Keluhan:</span> {booking.customer_notes}
            </div>
          )}
        </div>

        {/* Detail Layanan & Jadwal */}
        <div className="space-y-2 rounded-2xl border border-beige-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-brown-500">Layanan</span>
            <span className="text-sm font-bold text-brown-900">{booking.service_name}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-brown-500">Waktu & Durasi</span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-brown-900">
              <Clock className="h-4 w-4 text-brown-500" />
              {formatTimeShort(booking.start_time)} - {formatTimeShort(booking.end_time)} (
              {booking.service_duration_minutes} menit)
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-beige-100 pt-2">
            <span className="text-sm font-semibold text-brown-700">Total Tarif</span>
            <span className="text-base font-bold text-brown-900">
              {formatRupiah(booking.service_price)}
            </span>
          </div>
        </div>

        {booking.rejection_reason && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <span className="font-semibold">Alasan Penolakan:</span> {booking.rejection_reason}
          </div>
        )}

        {/* Aksi Status */}
        {booking.status === 'pending' && !rejectMode && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button
              variant="outline"
              onClick={() => setRejectMode(true)}
              disabled={busy}
              icon={<XCircle className="h-4 w-4 text-red-600" />}
              className="border-red-200 text-red-700 hover:bg-red-50"
            >
              Tolak
            </Button>
            <Button
              variant="success"
              onClick={handleAccept}
              loading={busy}
              icon={<Check className="h-4 w-4" />}
            >
              Terima Pesanan
            </Button>
          </div>
        )}

        {rejectMode && (
          <div className="space-y-3 rounded-2xl border border-red-200 bg-white p-4">
            <Textarea
              label="Alasan Penolakan"
              rows={2}
              placeholder="Contoh: Jadwal di jam tersebut sudah penuh / di luar area layanan"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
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

        {booking.status === 'confirmed' && (
          <div className="space-y-2.5">
            <Button
              fullWidth
              onClick={() => handleStatus('on_the_way')}
              loading={busy}
              icon={<Navigation className="h-4 w-4" />}
            >
              Berangkat ke Lokasi Pelanggan
            </Button>
            <Button
              variant="outline"
              fullWidth
              onClick={() => handleStatus('cancelled')}
              disabled={busy}
            >
              Batalkan Pesanan
            </Button>
          </div>
        )}

        {booking.status === 'on_the_way' && (
          <Button
            fullWidth
            onClick={() => handleStatus('in_progress')}
            loading={busy}
            icon={<Clock className="h-4 w-4" />}
          >
            Mulai Sesi Terapi
          </Button>
        )}

        {booking.status === 'in_progress' && (
          <Button
            variant="success"
            fullWidth
            onClick={() => handleStatus('completed')}
            loading={busy}
            icon={<Check className="h-4 w-4" />}
          >
            Selesaikan Layanan
          </Button>
        )}

        {booking.transaction && onOpenPayment && booking.status !== 'rejected' && (
          <div className="space-y-2">
            {booking.transaction.payment_status !== 'paid' && onMarkPaid && (
              <Button
                variant="success"
                fullWidth
                loading={busy}
                onClick={handleMarkPaid}
                icon={<Check className="h-4 w-4" />}
              >
                Tandai Lunas ({formatRupiah(booking.transaction.amount)})
              </Button>
            )}
            <Button
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => {
                onClose();
                onOpenPayment(booking);
              }}
              icon={<Wallet className="h-4 w-4" />}
            >
              Kelola Pembayaran ({formatRupiah(booking.transaction.amount)})
            </Button>
          </div>
        )}

        {onDelete && !confirmDelete && (
          <Button
            variant="outline"
            fullWidth
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="border-red-200 text-red-700 hover:bg-red-50"
            icon={<Trash2 className="h-4 w-4" />}
          >
            Hapus Pesanan
          </Button>
        )}

        {confirmDelete && (
          <div className="space-y-2.5 rounded-2xl border border-red-200 bg-red-50 p-3.5">
            <p className="text-xs font-semibold text-red-900">
              Yakin ingin menghapus pesanan {booking.booking_code}? Transaksi terkait juga akan
              dihapus.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
              >
                Batal
              </Button>
              <Button variant="danger" size="sm" loading={busy} onClick={handleDelete}>
                Ya, Hapus
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

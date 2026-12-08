import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, LocateFixed } from 'lucide-react';
import type {
  Booking,
  BreakTime,
  Holiday,
  OperatingHour,
  PaymentMethod,
  ServiceItem,
} from '../../types/database';
import type { CreateBookingInput } from '../../services/bookingService';
import {
  addMinutesToTime,
  formatRupiah,
  formatTimeShort,
  getTodayDateString,
  toTimeWithSeconds,
} from '../../utils/format';
import { checkLocalScheduleConflict } from '../../utils/schedule';
import { Button } from '../ui/Button';
import { Input, Select, Textarea } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface CreateBookingModalProps {
  open: boolean;
  initialBooking?: Booking | null;
  onClose: () => void;
  services: ServiceItem[];
  operatingHours: OperatingHour[];
  holidays: Holiday[];
  breakTimes: BreakTime[];
  bookings: Booking[];
  bufferMinutes: number;
  onSubmit: (input: CreateBookingInput, existingBooking?: Booking | null) => Promise<void>;
}

export function CreateBookingModal({
  open,
  initialBooking = null,
  onClose,
  services,
  operatingHours,
  holidays,
  breakTimes,
  bookings,
  bufferMinutes,
  onSubmit,
}: CreateBookingModalProps) {
  const activeServices = useMemo(() => services.filter((s) => s.is_active), [services]);
  const [serviceId, setServiceId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [bookingDate, setBookingDate] = useState(getTodayDateString());
  const [startTime, setStartTime] = useState('10:00');
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialBooking) {
      setServiceId(initialBooking.service_id || activeServices[0]?.id || '');
      setCustomerName(initialBooking.customer_name);
      setCustomerWhatsapp(initialBooking.customer_whatsapp);
      setCustomerAddress(initialBooking.customer_address);
      setCustomerNotes(initialBooking.customer_notes || '');
      setLatitude(initialBooking.customer_latitude);
      setLongitude(initialBooking.customer_longitude);
      setBookingDate(initialBooking.booking_date);
      setStartTime(formatTimeShort(initialBooking.start_time));
      setStatus(initialBooking.status === 'pending' ? 'pending' : 'confirmed');
      setPaymentMethod(initialBooking.transaction?.payment_method || 'cash');
    } else {
      setServiceId(activeServices[0]?.id || '');
      setCustomerName('');
      setCustomerWhatsapp('');
      setCustomerAddress('');
      setCustomerNotes('');
      setLatitude(null);
      setLongitude(null);
      setBookingDate(getTodayDateString());
      setStartTime('10:00');
      setStatus('confirmed');
      setPaymentMethod('cash');
    }
    setError(null);
  }, [open, initialBooking, activeServices]);

  const selectedService =
    activeServices.find((s) => s.id === serviceId) ?? activeServices[0] ?? null;

  const conflictCheck = useMemo(() => {
    if (!selectedService || !bookingDate || !startTime) {
      return { conflict: false, reason: null };
    }
    const endTime = addMinutesToTime(startTime, selectedService.duration_minutes);
    return checkLocalScheduleConflict({
      bookingDate,
      startTime: toTimeWithSeconds(startTime),
      endTime,
      excludeBookingId: initialBooking?.id,
      operatingHours,
      holidays,
      breakTimes,
      bookings,
      bufferMinutes,
    });
  }, [
    selectedService,
    bookingDate,
    startTime,
    initialBooking?.id,
    operatingHours,
    holidays,
    breakTimes,
    bookings,
    bufferMinutes,
  ]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setError('GPS tidak tersedia pada perangkat ini.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setLocating(false);
      },
      () => {
        setError('Gagal mengambil titik GPS. Pastikan izin lokasi aktif.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService && !initialBooking) {
      setError('Tambahkan layanan terlebih dahulu di menu Layanan.');
      return;
    }
    if (!customerName.trim() || !customerWhatsapp.trim() || !customerAddress.trim()) {
      setError('Nama pelanggan, nomor WhatsApp, dan alamat wajib diisi.');
      return;
    }
    if (status === 'confirmed' && conflictCheck.conflict) {
      setError(conflictCheck.reason || 'Jadwal bentrok.');
      return;
    }

    const svcName = selectedService?.name || initialBooking?.service_name || 'Layanan';
    const svcPrice = selectedService?.price ?? initialBooking?.service_price ?? 0;
    const svcDuration =
      selectedService?.duration_minutes ?? initialBooking?.service_duration_minutes ?? 60;

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(
        {
          customer_name: customerName,
          customer_whatsapp: customerWhatsapp,
          customer_address: customerAddress,
          customer_notes: customerNotes,
          customer_latitude: latitude,
          customer_longitude: longitude,
          service_id: selectedService?.id ?? initialBooking?.service_id ?? null,
          service_name: svcName,
          service_price: svcPrice,
          service_duration_minutes: svcDuration,
          booking_date: bookingDate,
          start_time: startTime,
          status,
          payment_method: paymentMethod,
        },
        initialBooking
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialBooking ? `Edit Pesanan ${initialBooking.booking_code}` : 'Tambah Pesanan Baru'}
      subtitle="Catat & perbarui booking pelanggan dengan pengecekan bentrok otomatis"
    >
      {activeServices.length === 0 && !initialBooking ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Belum ada layanan aktif. Silakan tambah layanan terlebih dahulu pada tab{' '}
          <strong>Layanan</strong>.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          {activeServices.length > 0 && (
            <Select
              label="Pilih Layanan"
              value={selectedService?.id ?? ''}
              onChange={(e) => setServiceId(e.target.value)}
            >
              {activeServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.duration_minutes} mnt • {formatRupiah(s.price)})
                </option>
              ))}
            </Select>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tanggal"
              type="date"
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              required
            />
            <Input
              label="Jam Mulai"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </div>

          {conflictCheck.conflict && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{conflictCheck.reason}</span>
            </div>
          )}

          <Input
            label="Nama Pelanggan"
            placeholder="Contoh: Ibu Sari"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />

          <Input
            label="Nomor WhatsApp"
            type="tel"
            placeholder="0812xxxxxxxx"
            value={customerWhatsapp}
            onChange={(e) => setCustomerWhatsapp(e.target.value)}
            required
          />

          <Textarea
            label="Alamat Lengkap"
            rows={2}
            placeholder="Jalan, nomor rumah, patokan"
            value={customerAddress}
            onChange={(e) => setCustomerAddress(e.target.value)}
            required
          />

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-beige-200 bg-white px-3.5 py-2.5">
            <div className="min-w-0 text-xs">
              <p className="font-semibold text-brown-800">Titik GPS (Opsional)</p>
              <p className="truncate text-brown-500">
                {latitude !== null && longitude !== null
                  ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
                  : 'Belum disematkan'}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              loading={locating}
              onClick={handleUseCurrentGps}
              icon={<LocateFixed className="h-4 w-4" />}
            >
              Ambil GPS
            </Button>
          </div>

          <Textarea
            label="Catatan / Keluhan (Opsional)"
            rows={2}
            placeholder="Contoh: Fokus punggung & bahu"
            value={customerNotes}
            onChange={(e) => setCustomerNotes(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'confirmed' | 'pending')}
            >
              <option value="confirmed">Dikonfirmasi</option>
              <option value="pending">Menunggu Konfirmasi</option>
            </Select>

            <Select
              label="Metode Pembayaran"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              <option value="cash">Tunai</option>
              <option value="transfer">Transfer Bank</option>
            </Select>
          </div>

          <Button
            type="submit"
            fullWidth
            loading={submitting}
            disabled={status === 'confirmed' && conflictCheck.conflict}
          >
            {initialBooking ? 'Simpan Perubahan' : 'Simpan Pesanan'}
          </Button>
        </form>
      )}
    </Modal>
  );
}

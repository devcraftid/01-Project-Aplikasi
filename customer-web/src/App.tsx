import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Flower2,
  HandHeart,
  HelpCircle,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  ThumbsUp,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { AboutPanel } from './components/AboutPanel';
import { BookingSuccessCard } from './components/BookingSuccessCard';
import { FaqPanel } from './components/FaqPanel';
import { ReviewsPanel } from './components/ReviewsPanel';
import { WhatsappIcon } from './components/WhatsappIcon';
import { isSupabaseConfigured } from './config/supabase';
import { customerBookingService } from './services/customerBookingService';
import type {
  BreakTime,
  BusinessProfile,
  BusySlot,
  CustomerReview,
  Holiday,
  OperatingHour,
  PaymentMethod,
  ServiceCatalogItem,
  SubmittedBookingResult,
} from './types/booking';
import {
  buildOsmEmbedUrl,
  buildWhatsappUrl,
  formatDateIndo,
  formatRupiah,
  generateAvailableSlots,
  getTodayDateString,
} from './utils/format';

export default function App() {
  const [mode, setMode] = useState<'book' | 'reviews' | 'about' | 'faq'>('book');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [services, setServices] = useState<ServiceCatalogItem[]>([]);
  const [operatingHours, setOperatingHours] = useState<OperatingHour[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [breakTimes, setBreakTimes] = useState<BreakTime[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [reviewCodePrefill, setReviewCodePrefill] = useState('');

  // Form booking
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>(getTodayDateString());
  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<SubmittedBookingResult | null>(null);
  const [waNotice, setWaNotice] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [data, loadedReviews] = await Promise.all([
        customerBookingService.loadInitialData(),
        customerBookingService.loadReviews(),
      ]);
      setBusiness(data.business);
      setServices(data.services);
      setOperatingHours(data.operatingHours);
      setHolidays(data.holidays);
      setBreakTimes(data.breakTimes);
      setReviews(loadedReviews);
      if (data.services.length > 0) {
        setSelectedServiceId((prev) => prev || data.services[0].id);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat layanan dari server. Pastikan migrasi SQL pelanggan sudah dijalankan.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  const refreshSlotsForDate = useCallback(async (dateStr: string) => {
    if (!isSupabaseConfigured || !dateStr) return;
    setLoadingSlots(true);
    try {
      const slots = await customerBookingService.getBusySlots(dateStr);
      setBusySlots(slots);
    } catch {
      setBusySlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    void refreshSlotsForDate(bookingDate);
    setSelectedTime('');
  }, [bookingDate, refreshSlotsForDate]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null,
    [services, selectedServiceId]
  );

  const slotData = useMemo(() => {
    if (!selectedService) {
      return { closedReason: null, slots: [] };
    }
    return generateAvailableSlots({
      bookingDate,
      durationMinutes: selectedService.duration_minutes,
      operatingHours,
      holidays,
      breakTimes,
      busySlots,
      bufferMinutes: business?.booking_buffer_minutes ?? 30,
    });
  }, [
    selectedService,
    bookingDate,
    operatingHours,
    holidays,
    breakTimes,
    busySlots,
    business?.booking_buffer_minutes,
  ]);

  const handleGetGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Browser Anda tidak mendukung GPS otomatis.');
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLatitude(lat);
        setLongitude(lng);
        setLocatingGps(false);

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
            { headers: { 'Accept-Language': 'id' } }
          );
          if (resp.ok) {
            const json = (await resp.json()) as { display_name?: string };
            if (json.display_name) {
              setCustomerAddress((prev) => (prev.trim() ? prev : json.display_name!));
            }
          }
        } catch {
          // Abaikan jika reverse geocoding tidak terjangkau
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'Izin GPS belum aktif atau ditolak browser. Aktifkan izin lokasi lalu klik tombol "Aktifkan GPS".'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError(
            'GPS perangkat belum aktif atau sinyal tidak terjangkau. Nyalakan GPS lalu klik "Aktifkan GPS".'
          );
        } else {
          setGpsError(
            'Gagal mengambil GPS otomatis (timeout). Pastikan GPS aktif lalu klik "Aktifkan GPS".'
          );
        }
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    handleGetGpsLocation();
  }, [handleGetGpsLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) {
      setSubmitError('Pilih layanan pijat terlebih dahulu.');
      return;
    }
    if (!selectedTime) {
      setSubmitError('Pilih jam layanan yang tersedia.');
      return;
    }
    if (!customerName.trim() || !customerWhatsapp.trim() || !customerAddress.trim()) {
      setSubmitError('Nama, nomor WhatsApp, dan alamat lengkap wajib diisi.');
      return;
    }
    if (latitude === null || longitude === null) {
      setSubmitError('Titik lokasi GPS wajib aktif terlebih dahulu. Klik tombol Aktifkan GPS.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await customerBookingService.submitBooking({
        customer_name: customerName,
        customer_whatsapp: customerWhatsapp,
        customer_address: customerAddress,
        customer_notes: customerNotes,
        service_id: selectedService.id,
        booking_date: bookingDate,
        start_time: selectedTime,
        payment_method: paymentMethod,
        customer_latitude: latitude,
        customer_longitude: longitude,
      });
      setSubmittedResult(res);
      setReviewCodePrefill(res.booking_code);
      setCustomerNotes('');
      await refreshSlotsForDate(bookingDate);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim pesanan.');
      await refreshSlotsForDate(bookingDate);
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappNumber =
    business?.whatsapp_number?.trim() ||
    String(import.meta.env.VITE_WHATSAPP_NUMBER ?? '').trim();
  const whatsappConsultUrl = whatsappNumber
    ? buildWhatsappUrl(
        whatsappNumber,
        `Halo ${business?.business_name || 'HomeCare Massage'}, saya ingin konsultasi mengenai layanan pijat homecare.`
      )
    : null;

  return (
    <div className="min-h-screen bg-cream-100 text-brown-900">
      {/* Header */}
      <header className="border-b border-beige-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brown-700 text-cream-100">
              <Flower2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-brown-900">
                {business?.business_name || 'HomeCare Massage'}
              </h1>
              <p className="truncate text-xs text-brown-500">
                {business?.therapist_name
                  ? `Terapis: ${business.therapist_name} • Pijat Panggilan ke Rumah`
                  : 'Layanan Pijat Homecare Profesional'}
              </p>
            </div>
          </div>

          {whatsappConsultUrl ? (
            <a
              href={whatsappConsultUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <WhatsappIcon className="h-4 w-4" />
              Konsultasi WA
            </a>
          ) : (
            <button
              type="button"
              onClick={() =>
                setWaNotice(
                  'Nomor WhatsApp terapis belum diisi di Aplikasi Admin → Pengaturan.'
                )
              }
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <WhatsappIcon className="h-4 w-4" />
              Konsultasi WA
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6 pb-24">
        {/* Info Usaha & Area Layanan */}
        {business && (
          <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
            {business.description && (
              <p className="text-sm leading-relaxed text-brown-700">{business.description}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-brown-600">
              {business.therapist_name && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cream-100 px-3 py-1 font-semibold text-brown-800">
                  <UserCheck className="h-3.5 w-3.5 text-brown-600" />
                  Terapis Tunggal: {business.therapist_name}
                </span>
              )}
              {business.service_areas?.length > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-beige-100 px-3 py-1 font-semibold text-brown-800">
                  <MapPin className="h-3.5 w-3.5 text-brown-600" />
                  Area: {business.service_areas.join(', ')}
                </span>
              )}
            </div>
          </section>
        )}

        {/* Navigasi Menu Utama */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-beige-200 bg-white p-1.5 shadow-soft">
          {(
            [
              { id: 'book', label: 'Pesan', icon: CalendarDays },
              { id: 'reviews', label: 'Rating', icon: ThumbsUp },
              { id: 'about', label: 'Tentang', icon: Info },
              { id: 'faq', label: 'FAQ', icon: HelpCircle },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-1.5 text-xs font-bold transition-colors sm:text-sm ${
                  active ? 'bg-brown-700 text-white' : 'text-brown-700 hover:bg-cream-50'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {!isSupabaseConfigured ? (
          <div className="rounded-3xl border border-amber-200 bg-white p-6 text-sm text-brown-700">
            Konfigurasi Supabase belum diisi pada <code>customer-web/.env</code>.
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-beige-200 bg-white py-14">
            <Loader2 className="h-8 w-8 animate-spin text-brown-600" />
            <p className="mt-3 text-sm font-medium text-brown-600">Memuat katalog layanan...</p>
          </div>
        ) : loadError ? (
          <div className="rounded-3xl border border-red-200 bg-white p-6 text-center space-y-3">
            <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
            <p className="text-sm text-brown-700">{loadError}</p>
            <button
              type="button"
              onClick={() => void fetchCatalog()}
              className="rounded-xl border border-beige-300 px-4 py-2 text-xs font-semibold text-brown-800"
            >
              Muat Ulang
            </button>
          </div>
        ) : mode === 'reviews' ? (
          <ReviewsPanel
            reviews={reviews}
            initialBookingCode={reviewCodePrefill}
            onReviewSubmitted={(newReview) => {
              setReviews((prev) => [newReview, ...prev.filter((r) => r.id !== newReview.id)]);
              setReviewCodePrefill('');
            }}
            onSubmitReview={(input) => customerBookingService.submitReview(input)}
          />
        ) : mode === 'about' ? (
          <AboutPanel
            business={business}
            operatingHours={operatingHours}
            services={services}
            onBook={() => setMode('book')}
          />
        ) : mode === 'faq' ? (
          <FaqPanel
            business={business}
            operatingHours={operatingHours}
            onBook={() => setMode('book')}
          />
        ) : submittedResult ? (
          <BookingSuccessCard
            result={submittedResult}
            business={business}
            onBookAnother={() => {
              setSubmittedResult(null);
              setSelectedTime('');
            }}
          />
        ) : services.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-beige-300 bg-white p-8 text-center">
            <HandHeart className="mx-auto h-8 w-8 text-brown-500" />
            <h2 className="mt-3 text-base font-bold text-brown-900">
              Layanan Belum Tersedia
            </h2>
            <p className="mt-1 text-sm text-brown-500">
              Admin belum menambahkan layanan pijat aktif. Silakan hubungi WhatsApp terapis.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Step 1: Pilih Layanan */}
            <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
              <h2 className="text-base font-bold text-brown-900">1. Pilih Layanan Pijat</h2>
              <div className="space-y-2.5">
                {services.map((service) => {
                  const selected = selectedService?.id === service.id;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        setSelectedTime('');
                      }}
                      className={`flex w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-brown-700 bg-cream-100 ring-2 ring-brown-700/15'
                          : 'border-beige-200 bg-white hover:bg-cream-50'
                      }`}
                    >
                      {service.image_url ? (
                        <img
                          src={service.image_url}
                          alt={service.name}
                          className="h-20 w-20 shrink-0 rounded-xl border border-beige-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-beige-100 text-brown-600">
                          <HandHeart className="h-6 w-6" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-brown-900">{service.name}</p>
                          {selected && (
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brown-700 text-white">
                              <Check className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-bold text-brown-700">
                          {formatRupiah(service.price)}
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-brown-500">
                          <Clock className="h-3.5 w-3.5" />
                          Durasi {service.duration_minutes} menit
                        </p>
                        {service.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-brown-600">
                            {service.description}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Tanggal & Jam */}
            <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3.5">
              <h2 className="text-base font-bold text-brown-900">2. Pilih Tanggal & Jam</h2>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-brown-800">
                  <CalendarDays className="h-4 w-4 text-brown-600" />
                  Tanggal Layanan
                </label>
                <input
                  type="date"
                  min={getTodayDateString()}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm font-semibold text-brown-900 focus:border-brown-600 focus:outline-none"
                  required
                />
                <p className="mt-1 text-xs text-brown-500">{formatDateIndo(bookingDate)}</p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-brown-800">Jam Tersedia</span>
                  {loadingSlots && (
                    <span className="inline-flex items-center gap-1 text-xs text-brown-500">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memeriksa jadwal...
                    </span>
                  )}
                </div>

                {slotData.closedReason ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                    {slotData.closedReason}
                  </div>
                ) : slotData.slots.length === 0 ? (
                  <div className="rounded-2xl border border-beige-200 bg-cream-50 p-3.5 text-xs text-brown-600">
                    Tidak ada slot tersedia untuk durasi layanan ini pada tanggal tersebut.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slotData.slots.map((slot) => {
                      const isSelected = selectedTime === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setSelectedTime(slot.time)}
                          title={slot.reason}
                          className={`min-h-[46px] rounded-xl border px-2 text-sm font-bold transition-colors ${
                            !slot.available
                              ? 'cursor-not-allowed border-beige-100 bg-stone-100 text-stone-400 line-through'
                              : isSelected
                              ? 'border-brown-700 bg-brown-700 text-white'
                              : 'border-beige-300 bg-white text-brown-900 hover:bg-cream-100'
                          }`}
                        >
                          {slot.time}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Step 3: Data Pelanggan */}
            <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3.5">
              <h2 className="text-base font-bold text-brown-900">3. Data Pelanggan & Alamat</h2>

              {submitError && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
                  {submitError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brown-800">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Ibu Sari"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brown-800">
                  Nomor WhatsApp Aktif
                </label>
                <input
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  className="min-h-[48px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brown-800">
                  Alamat Lengkap Kunjungan
                </label>
                <textarea
                  rows={3}
                  placeholder="Nama jalan, nomor rumah, blok/patokan, kecamatan"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 py-3 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
                  required
                />
                {business?.service_areas && business.service_areas.length > 0 && (
                  <p className="mt-1 text-xs text-brown-500">
                    Area layanan kami: {business.service_areas.join(', ')}
                  </p>
                )}
              </div>

              {/* Lokasi GPS / Peta (Wajib) */}
              <div
                className={`space-y-2.5 rounded-2xl border p-3.5 ${
                  latitude === null
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-emerald-200 bg-emerald-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-brown-900">
                        Titik Lokasi GPS (Peta)
                      </p>
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Wajib
                      </span>
                    </div>
                    <p className="text-xs text-brown-600">
                      Wajib disematkan agar terapis tahu lokasi kunjungan Anda
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGetGpsLocation}
                    disabled={locatingGps}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-brown-700 px-3.5 text-xs font-semibold text-white hover:bg-brown-800 disabled:opacity-50"
                  >
                    {locatingGps ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LocateFixed className="h-4 w-4" />
                    )}
                    {locatingGps
                      ? 'Mendeteksi...'
                      : latitude !== null
                      ? 'Perbarui GPS'
                      : 'Aktifkan GPS'}
                  </button>
                </div>

                {locatingGps && latitude === null && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-brown-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Sedang mengambil titik lokasi GPS Anda secara otomatis...
                  </p>
                )}

                {gpsError && (
                  <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3">
                    <p className="text-xs font-medium text-red-700">{gpsError}</p>
                    <button
                      type="button"
                      onClick={handleGetGpsLocation}
                      disabled={locatingGps}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-red-700 px-3.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                    >
                      <LocateFixed className="h-3.5 w-3.5" />
                      Klik untuk Mengaktifkan GPS
                    </button>
                  </div>
                )}

                {latitude !== null && longitude !== null && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-700">
                        Lokasi tersimpan ({latitude.toFixed(5)}, {longitude.toFixed(5)})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setLatitude(null);
                          setLongitude(null);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Pin
                      </button>
                    </div>
                    <div className="overflow-hidden rounded-2xl border border-beige-200 bg-white">
                      <iframe
                        title="Pratinjau Lokasi GPS"
                        src={buildOsmEmbedUrl(latitude, longitude)}
                        className="h-44 w-full border-0"
                        loading="lazy"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brown-800">
                  Catatan / Keluhan (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Contoh: Pegal di bahu dan punggung"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 py-3 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brown-800">
                  Metode Pembayaran
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'cash', label: 'Tunai di Tempat' },
                    { id: 'transfer', label: 'Transfer Bank' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentMethod(opt.id as PaymentMethod)}
                      className={`min-h-[46px] rounded-2xl border px-3 text-sm font-semibold ${
                        paymentMethod === opt.id
                          ? 'border-brown-700 bg-beige-100 text-brown-900'
                          : 'border-beige-200 bg-white text-brown-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(!selectedTime || latitude === null || longitude === null) && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  {!selectedTime && <p>• Pilih jam layanan terlebih dahulu.</p>}
                  {(latitude === null || longitude === null) && (
                    <p>• Aktifkan GPS untuk menyematkan lokasi Anda.</p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !selectedTime || latitude === null || longitude === null}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brown-700 px-6 text-base font-bold text-white shadow-soft hover:bg-brown-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-5 w-5 animate-spin" />}
                Kirim Pesanan ({formatRupiah(selectedService?.price ?? 0)})
              </button>
            </section>
          </form>
        )}
      </main>

      {waNotice && (
        <div className="fixed bottom-20 right-5 z-50 max-w-xs rounded-2xl border border-amber-200 bg-white p-3.5 text-xs text-brown-800 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <p className="leading-relaxed">{waNotice}</p>
            <button
              type="button"
              onClick={() => setWaNotice(null)}
              className="shrink-0 font-bold text-brown-500 hover:text-brown-800"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {whatsappConsultUrl ? (
        <a
          href={whatsappConsultUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Konsultasi via WhatsApp"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        >
          <WhatsappIcon className="h-5 w-5" />
          <span>Konsultasi</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={() =>
            setWaNotice(
              'Nomor WhatsApp terapis belum diisi di Aplikasi Admin → Pengaturan.'
            )
          }
          aria-label="Konsultasi via WhatsApp"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        >
          <WhatsappIcon className="h-5 w-5" />
          <span>Konsultasi</span>
        </button>
      )}
    </div>
  );
}

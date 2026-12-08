import { useEffect, useState } from 'react';
import {
  Award,
  CalendarDays,
  Camera,
  Clock,
  Flower2,
  HandHeart,
  MapPin,
  MessageCircle,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import customerSessionImage from '../assets/foto-bersama-customer.jpg';
import certificateImage from '../assets/sertifikat-slimming-lymphatic.jpg';
import therapistCertificateImage from '../assets/terapis-jeni-sertifikat.jpg';
import type {
  BusinessProfile,
  OperatingHour,
  ServiceCatalogItem,
} from '../types/booking';
import {
  buildWhatsappUrl,
  formatRupiah,
  formatTimeShort,
} from '../utils/format';

interface AboutPanelProps {
  business: BusinessProfile | null;
  operatingHours: OperatingHour[];
  services: ServiceCatalogItem[];
  onBook: () => void;
}

const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

interface PreviewPhoto {
  src: string;
  title: string;
  alt: string;
}

const CERTIFICATE_GALLERY = [
  {
    src: therapistCertificateImage,
    title: 'Terapis Jeni Anggraini & Sertifikat Pelatihan Slimming Lymphatic',
    alt: 'Foto terapis Jeni Anggraini memegang Sertifikat Pelatihan Slimming Lymphatic',
    label: 'Lihat Foto',
    imgClassName: 'aspect-[4/3] w-full object-cover object-top',
  },
  {
    src: certificateImage,
    title: 'Sertifikat Pelatihan Slimming Lymphatic — Jeni Anggraini',
    alt: 'Sertifikat Pelatihan Slimming Lymphatic atas nama Jeni Anggraini',
    label: 'Perbesar Sertifikat',
    imgClassName: 'aspect-[4/3] w-full object-cover object-center',
  },
];

export function AboutPanel({
  business,
  operatingHours,
  services,
  onBook,
}: AboutPanelProps) {
  const [previewPhoto, setPreviewPhoto] = useState<PreviewPhoto | null>(null);

  useEffect(() => {
    if (!previewPhoto) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewPhoto(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewPhoto]);
  const businessName = business?.business_name || 'HomeCare Massage';
  const therapistName = business?.therapist_name || 'Terapis Berpengalaman';
  const description =
    business?.description?.trim() ||
    'Layanan pijat refleksi & relaksasi panggilan ke rumah. Terapis datang langsung ke lokasi Anda dengan perlengkapan bersih dan nyaman.';

  const hoursMap = new Map(operatingHours.map((item) => [item.day_of_week, item]));
  const waUrl = business?.whatsapp_number
    ? buildWhatsappUrl(
        business.whatsapp_number,
        `Halo ${businessName}, saya ingin bertanya mengenai layanan pijat homecare.`
      )
    : '#';

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brown-700 text-white">
            <Flower2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-brown-900">
              Tentang {businessName}
            </h2>
            <p className="mt-0.5 text-xs text-brown-500">
              Layanan HomeCare Massage ke rumah Anda
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-brown-700">{description}</p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-2xl border border-beige-200 bg-cream-50 px-3.5 py-2.5">
            <UserCheck className="h-4 w-4 shrink-0 text-brown-600" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-brown-500">Terapis</p>
              <p className="truncate text-xs font-bold text-brown-900">
                {therapistName}
              </p>
            </div>
          </div>

          {business?.address ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-beige-200 bg-cream-50 px-3.5 py-2.5">
              <MapPin className="h-4 w-4 shrink-0 text-brown-600" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-brown-500">Lokasi Basis</p>
                <p className="truncate text-xs font-bold text-brown-900">
                  {business.address}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-brown-600" />
          <h3 className="text-sm font-bold text-brown-900">
            Sertifikasi &amp; Pelatihan Terapis
          </h3>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {CERTIFICATE_GALLERY.map((photo) => (
            <button
              key={photo.title}
              type="button"
              onClick={() =>
                setPreviewPhoto({
                  src: photo.src,
                  title: photo.title,
                  alt: photo.alt,
                })
              }
              className="group relative block w-full overflow-hidden rounded-2xl border border-beige-200 bg-cream-50 text-left focus:outline-none focus:ring-2 focus:ring-brown-700/30"
            >
              <img
                src={photo.src}
                alt={photo.alt}
                className={`${photo.imgClassName} transition-transform duration-300 group-hover:scale-[1.01]`}
              />
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-brown-900/80 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                <ZoomIn className="h-3.5 w-3.5" />
                {photo.label}
              </span>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-beige-200 bg-cream-50/70 px-3.5 py-2.5">
          <p className="text-xs font-bold text-brown-900">
            Sertifikat Partisipasi Pelatihan Slimming Lymphatic
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-brown-600">
            Atas nama <span className="font-semibold text-brown-800">Jeni Anggraini</span>{' '}
            &mdash; diselenggarakan oleh PT Raja Bintang Prima di bidang layanan kesehatan
            &amp; kecantikan (Tangerang, 20 September 2025).
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-brown-600" />
          <h3 className="text-sm font-bold text-brown-900">
            Dokumentasi Bersama Customer
          </h3>
        </div>

        <button
          type="button"
          onClick={() =>
            setPreviewPhoto({
              src: customerSessionImage,
              title: 'Dokumentasi Terapis Bersama Customer',
              alt: 'Foto terapis HomeCare Massage bersama customer setelah sesi layanan',
            })
          }
          className="group relative block w-full overflow-hidden rounded-2xl border border-beige-200 bg-cream-50 text-left focus:outline-none focus:ring-2 focus:ring-brown-700/30"
        >
          <img
            src={customerSessionImage}
            alt="Foto terapis HomeCare Massage bersama customer setelah sesi layanan"
            className="aspect-[4/3] w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.01]"
          />
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-brown-900/80 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            <ZoomIn className="h-3.5 w-3.5" />
            Lihat Foto
          </span>
        </button>

        <div className="rounded-2xl border border-beige-200 bg-cream-50/70 px-3.5 py-2.5">
          <p className="text-xs font-bold text-brown-900">
            Pelayanan HomeCare Langsung ke Lokasi Anda
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-brown-600">
            Momen kebersamaan terapis bersama customer dengan pelayanan ramah, nyaman, dan
            profesional di tempat customer.
          </p>
        </div>
      </section>

      {business?.service_areas && business.service_areas.length > 0 && (
        <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-brown-600" />
            <h3 className="text-sm font-bold text-brown-900">Area Jangkauan Layanan</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {business.service_areas.map((area) => (
              <span
                key={area}
                className="rounded-full border border-beige-200 bg-cream-50 px-3 py-1 text-xs font-semibold text-brown-800"
              >
                {area}
              </span>
            ))}
          </div>
        </section>
      )}

      {operatingHours.length > 0 && (
        <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-brown-600" />
            <h3 className="text-sm font-bold text-brown-900">Jam Operasional</h3>
          </div>
          <div className="divide-y divide-beige-100 rounded-2xl border border-beige-200 bg-cream-50/70">
            {ORDERED_WEEKDAYS.map((dayIndex) => {
              const entry = hoursMap.get(dayIndex);
              const isOpen = Boolean(entry?.is_open);
              return (
                <div
                  key={dayIndex}
                  className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                >
                  <span className="font-semibold text-brown-800">
                    {DAY_NAMES_ID[dayIndex]}
                  </span>
                  <span
                    className={
                      isOpen
                        ? 'font-semibold text-brown-700'
                        : 'font-medium text-brown-400'
                    }
                  >
                    {isOpen && entry
                      ? `${formatTimeShort(entry.open_time)} - ${formatTimeShort(
                          entry.close_time
                        )} WIB`
                      : 'Tutup / Libur'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {services.length > 0 && (
        <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
          <div className="flex items-center gap-2">
            <HandHeart className="h-4 w-4 text-brown-600" />
            <h3 className="text-sm font-bold text-brown-900">Daftar Layanan</h3>
          </div>
          <div className="space-y-2">
            {services.map((service) => (
              <div
                key={service.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-beige-200 bg-cream-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-brown-900">
                    {service.name}
                  </p>
                  <p className="text-[11px] text-brown-500">
                    Durasi {service.duration_minutes} menit
                  </p>
                </div>
                <span className="shrink-0 text-xs font-bold text-brown-800">
                  {formatRupiah(service.price)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={onBook}
          className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-brown-700 px-5 text-sm font-bold text-white shadow-soft hover:bg-brown-800"
        >
          <CalendarDays className="h-4 w-4" />
          Pesan Layanan Sekarang
        </button>

        {business?.whatsapp_number && (
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-beige-300 bg-white px-5 text-sm font-bold text-brown-800 hover:bg-cream-50"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            Chat WhatsApp
          </a>
        )}
      </div>

      {previewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewPhoto.title}
          onClick={() => setPreviewPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-brown-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-3xl border border-beige-200 bg-white p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <p className="text-xs font-bold text-brown-900">{previewPhoto.title}</p>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="Tutup pratinjau foto"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-beige-200 bg-cream-50 text-brown-700 hover:bg-beige-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewPhoto.src}
              alt={previewPhoto.alt}
              className="max-h-[78vh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

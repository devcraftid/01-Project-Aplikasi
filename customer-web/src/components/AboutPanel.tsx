import {
  CalendarDays,
  Clock,
  Flower2,
  HandHeart,
  MapPin,
  MessageCircle,
  UserCheck,
} from 'lucide-react';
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

export function AboutPanel({
  business,
  operatingHours,
  services,
  onBook,
}: AboutPanelProps) {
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
    </div>
  );
}

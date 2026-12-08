import { useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  HelpCircle,
  MessageCircle,
} from 'lucide-react';
import type { BusinessProfile, OperatingHour } from '../types/booking';
import { buildWhatsappUrl, formatTimeShort } from '../utils/format';

interface FaqPanelProps {
  business: BusinessProfile | null;
  operatingHours: OperatingHour[];
  onBook: () => void;
}

interface FaqItem {
  question: string;
  answer: string;
}

export function FaqPanel({ business, operatingHours, onBook }: FaqPanelProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const businessName = business?.business_name || 'HomeCare Massage';
  const areasText =
    business?.service_areas && business.service_areas.length > 0
      ? business.service_areas.join(', ')
      : 'wilayah sekitar domisili terapis';
  const bufferMinutes = business?.booking_buffer_minutes ?? 30;

  const openDays = operatingHours.filter((item) => item.is_open);
  const firstOpen = openDays[0];
  const hoursSummary = firstOpen
    ? `Umumnya melayani pukul ${formatTimeShort(
        firstOpen.open_time
      )} - ${formatTimeShort(
        firstOpen.close_time
      )} WIB (jadwal lengkap per hari tersedia di menu Tentang).`
    : 'Jam operasional mengikuti jadwal aktif yang tampil pada pilihan jam booking.';

  const faqItems: FaqItem[] = [
    {
      question: 'Bagaimana cara memesan layanan pijat ke rumah?',
      answer:
        'Buka menu Pesan, pilih layanan pijat yang diinginkan, tentukan tanggal serta jam yang tersedia, isi nama, nomor WhatsApp, dan alamat lengkap, lalu ambil titik GPS Anda sebelum menekan tombol Pesan Sekarang.',
    },
    {
      question: 'Mengapa titik lokasi GPS wajib diisi saat memesan?',
      answer:
        'Titik GPS membantu terapis menemukan rumah Anda secara akurat melalui navigasi peta sehingga terapis bisa tiba tepat waktu tanpa tersesat.',
    },
    {
      question: 'Area mana saja yang dilayani oleh HomeCare Massage?',
      answer: `Saat ini ${businessName} menjangkau area ${areasText}. Jika lokasi Anda berada di perbatasan area layanan, Anda bisa konfirmasi terlebih dahulu melalui WhatsApp terapis.`,
    },
    {
      question: 'Kapan jam operasional dan apakah ada jeda antar sesi?',
      answer: `${hoursSummary} Sistem otomatis menyisakan jeda ${bufferMinutes} menit antar pesanan untuk waktu perjalanan dan persiapan terapis.`,
    },
    {
      question: 'Bagaimana metode pembayarannya?',
      answer:
        'Anda dapat memilih pembayaran Tunai langsung setelah sesi selesai atau Transfer Bank. Setelah pemesanan berhasil dikirim, Anda juga dapat langsung mengonfirmasi pesanan lewat tombol WhatsApp.',
    },
    {
      question: 'Bagaimana jika ingin ubah jadwal atau membatalkan pesanan?',
      answer:
        'Jika perlu menjadwal ulang atau membatalkan pesanan, silakan segera hubungi terapis via WhatsApp dengan menyebutkan nama dan jadwal pesanan Anda agar slot dapat disesuaikan.',
    },
  ];

  const waUrl = business?.whatsapp_number
    ? buildWhatsappUrl(
        business.whatsapp_number,
        `Halo ${businessName}, saya ingin bertanya mengenai layanan pijat.`
      )
    : '#';

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brown-700 text-white">
            <HelpCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-brown-900">
              Pertanyaan Umum (FAQ)
            </h2>
            <p className="mt-0.5 text-xs text-brown-500">
              Informasi seputar pemesanan, area layanan, dan pembayaran
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.question}
                className="overflow-hidden rounded-2xl border border-beige-200 bg-cream-50/70"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
                >
                  <span className="text-sm font-bold text-brown-900">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-brown-600 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-beige-200/80 bg-white px-4 py-3 text-sm leading-relaxed text-brown-700">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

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
            Tanya via WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}

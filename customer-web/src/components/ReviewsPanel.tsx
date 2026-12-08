import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Loader2,
  MessageSquareQuote,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import type { CustomerReview } from '../types/booking';

interface ReviewsPanelProps {
  reviews: CustomerReview[];
  initialBookingCode?: string;
  onReviewSubmitted: (newReview: CustomerReview) => void;
  onSubmitReview: (input: {
    booking_code: string;
    rating: number;
    comment: string;
  }) => Promise<CustomerReview>;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Perlu Perbaikan',
  2: 'Kurang',
  3: 'Cukup',
  4: 'Puas',
  5: 'Sangat Puas',
};

function formatReviewDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function ReviewsPanel({
  reviews,
  initialBookingCode = '',
  onReviewSubmitted,
  onSubmitReview,
}: ReviewsPanelProps) {
  const [bookingCode, setBookingCode] = useState(initialBookingCode);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = reviews.length;
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    for (const r of reviews) {
      const score = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[score] = (counts[score] ?? 0) + 1;
      sum += score;
    }
    const average = total > 0 ? (sum / total).toFixed(1) : '0.0';
    return { total, counts, average };
  }, [reviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = bookingCode.trim().toUpperCase();
    if (!cleanedCode) {
      setError('Kode booking wajib diisi untuk verifikasi ulasan.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const created = await onSubmitReview({
        booking_code: cleanedCode,
        rating,
        comment: comment.trim(),
      });
      onReviewSubmitted(created);
      setBookingCode('');
      setComment('');
      setRating(5);
      setSuccessMsg(
        `Terima kasih, ulasan untuk kode booking ${created.booking_code} berhasil dipublikasikan.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim ulasan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Ringkasan Rating Kepuasan */}
      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brown-700 text-white">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-brown-900">
                Rating &amp; Ulasan Pelanggan
              </h2>
              <p className="mt-0.5 text-xs text-brown-500">
                Terverifikasi langsung dengan kode booking resmi
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-beige-200 bg-cream-50 px-3.5 py-2 text-right">
            <p className="text-lg font-bold leading-none text-brown-900">
              {stats.total > 0 ? `${stats.average}/5` : '-'}
            </p>
            <p className="mt-1 text-[11px] font-medium text-brown-500">
              {stats.total} ulasan
            </p>
          </div>
        </div>

        <div className="space-y-1.5 rounded-2xl border border-beige-200 bg-cream-50/70 p-3.5">
          {[5, 4, 3, 2, 1].map((score) => {
            const count = stats.counts[score] ?? 0;
            const percent = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div key={score} className="flex items-center gap-2.5 text-xs">
                <span className="w-24 shrink-0 font-semibold text-brown-800">
                  {score}/5 {RATING_LABELS[score]}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-beige-200">
                  <div
                    className="h-full rounded-full bg-brown-700 transition-all"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <span className="w-7 text-right font-semibold text-brown-600">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Form Kirim Rating (Wajib Kode Booking) */}
      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brown-700" />
          <h3 className="text-sm font-bold text-brown-900">
            Tulis Rating &amp; Ulasan Anda
          </h3>
        </div>
        <p className="text-xs text-brown-600">
          Masukkan kode booking dari pemesanan Anda (1 kode booking hanya bisa memberi 1 ulasan).
        </p>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-brown-800">
              Kode Booking <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={bookingCode}
              onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
              placeholder="Contoh: HC-261208-AB12"
              className="min-h-[46px] w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 text-sm font-semibold uppercase tracking-wide text-brown-900 focus:border-brown-600 focus:outline-none"
              required
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-brown-800">
                Pilih Tingkat Kepuasan
              </label>
              <span className="rounded-full bg-beige-100 px-2.5 py-0.5 text-[11px] font-bold text-brown-800">
                {rating}/5 &bull; {RATING_LABELS[rating]}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((score) => {
                const selected = rating === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setRating(score)}
                    className={`flex min-h-[46px] flex-col items-center justify-center rounded-2xl border px-1 py-1.5 transition-colors ${
                      selected
                        ? 'border-brown-700 bg-brown-700 text-white'
                        : 'border-beige-200 bg-cream-50 text-brown-800 hover:bg-beige-100'
                    }`}
                  >
                    <span className="text-sm font-bold leading-none">{score}</span>
                    <span
                      className={`mt-1 text-[10px] leading-none ${
                        selected ? 'text-beige-100' : 'text-brown-500'
                      }`}
                    >
                      {score === 5 ? 'Terbaik' : score === 1 ? 'Kurang' : 'Skor'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-brown-800">
              Ulasan Anda (Opsional)
            </label>
            <textarea
              rows={3}
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Bagikan pengalaman layanan pijat homecare Anda..."
              className="w-full rounded-2xl border border-beige-300 bg-cream-50 px-4 py-3 text-sm text-brown-900 focus:border-brown-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brown-700 px-5 text-sm font-bold text-white shadow-soft hover:bg-brown-800 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ThumbsUp className="h-4 w-4" />
            )}
            Kirim Rating &amp; Ulasan
          </button>
        </form>
      </section>

      {/* Daftar Ulasan Terverifikasi */}
      <section className="rounded-3xl border border-beige-200 bg-white p-5 shadow-soft space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquareQuote className="h-4 w-4 text-brown-600" />
          <h3 className="text-sm font-bold text-brown-900">
            Ulasan Terverifikasi ({reviews.length})
          </h3>
        </div>

        {reviews.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-beige-300 bg-cream-50/70 p-6 text-center">
            <ThumbsUp className="mx-auto h-7 w-7 text-brown-400" />
            <p className="mt-2 text-sm font-bold text-brown-900">
              Belum Ada Ulasan Pelanggan
            </p>
            <p className="mt-1 text-xs text-brown-500">
              Pelanggan yang sudah memesan dapat memberikan rating memakai kode booking-nya di form atas.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="rounded-2xl border border-beige-200 bg-cream-50/70 p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-brown-900">
                      {review.customer_name}
                    </p>
                    <p className="truncate text-[11px] text-brown-500">
                      {review.service_name} &bull; {formatReviewDate(review.created_at)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brown-700 px-2.5 py-1 text-[11px] font-bold text-white">
                    {review.rating}/5 &bull; {RATING_LABELS[review.rating] ?? 'Puas'}
                  </span>
                </div>

                {review.comment ? (
                  <p className="text-xs leading-relaxed text-brown-700">
                    &ldquo;{review.comment}&rdquo;
                  </p>
                ) : null}

                <p className="text-[10px] font-semibold uppercase tracking-wide text-brown-400">
                  Terverifikasi &bull; {review.booking_code}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

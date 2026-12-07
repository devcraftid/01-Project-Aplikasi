import type { BookingStatus, PaymentStatus } from '../../types/database';
import { BOOKING_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../../utils/format';

const BOOKING_BADGE_CLASSES: Record<BookingStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  confirmed: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  on_the_way: 'bg-sky-100 text-sky-900 border-sky-200',
  in_progress: 'bg-brown-700 text-white border-brown-700',
  completed: 'bg-beige-200 text-brown-900 border-beige-300',
  rejected: 'bg-red-100 text-red-800 border-red-200',
  cancelled: 'bg-stone-200 text-stone-700 border-stone-300',
};

const PAYMENT_BADGE_CLASSES: Record<PaymentStatus, string> = {
  pending: 'bg-amber-100 text-amber-900 border-amber-200',
  paid: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  refunded: 'bg-stone-200 text-stone-700 border-stone-300',
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${BOOKING_BADGE_CLASSES[status]}`}
    >
      {BOOKING_STATUS_LABEL[status]}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${PAYMENT_BADGE_CLASSES[status]}`}
    >
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}

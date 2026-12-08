import { Clock, MapPin, MessageCircle, User } from 'lucide-react';
import type { Booking } from '../../types/database';
import {
  formatDateShortIndo,
  formatRupiah,
  formatTimeShort,
} from '../../utils/format';
import { BookingStatusBadge, PaymentStatusBadge } from '../ui/Badge';
import { Card } from '../ui/Card';

interface BookingCardProps {
  booking: Booking;
  onSelect: (booking: Booking) => void;
  onLongPress?: (booking: Booking) => void;
}

export function BookingCard({ booking, onSelect, onLongPress }: BookingCardProps) {
  return (
    <Card
      onClick={() => onSelect(booking)}
      onLongPress={onLongPress ? () => onLongPress(booking) : undefined}
      className="space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tracking-wide text-brown-500">
              {booking.booking_code}
            </span>
            {booking.transaction && (
              <PaymentStatusBadge status={booking.transaction.payment_status} />
            )}
          </div>
          <h3 className="mt-1 flex items-center gap-1.5 truncate text-base font-bold text-brown-900">
            <User className="h-4 w-4 shrink-0 text-brown-500" />
            <span className="truncate">{booking.customer_name}</span>
          </h3>
        </div>
        <BookingStatusBadge status={booking.status} />
      </div>

      <div className="rounded-xl bg-cream-100 px-3 py-2.5 text-sm">
        <div className="flex items-center justify-between gap-2 font-semibold text-brown-900">
          <span className="truncate">{booking.service_name}</span>
          <span className="shrink-0 text-brown-700">{formatRupiah(booking.service_price)}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brown-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatDateShortIndo(booking.booking_date)} • {formatTimeShort(booking.start_time)} -{' '}
            {formatTimeShort(booking.end_time)} ({booking.service_duration_minutes} mnt)
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-brown-600">
        <span className="flex min-w-0 items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brown-500" />
          <span className="truncate">{booking.customer_address}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-medium text-emerald-700">
          <MessageCircle className="h-3.5 w-3.5" />
          {booking.customer_whatsapp}
        </span>
      </div>
    </Card>
  );
}

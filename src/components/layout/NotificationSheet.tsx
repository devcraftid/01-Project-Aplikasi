import { Bell, CheckCheck, Trash2, Volume2 } from 'lucide-react';
import type { BookingNotificationItem } from '../../hooks/useRealtimeBookings';
import { orderAlertService } from '../../services/orderAlertService';
import { formatDateTimeIndo } from '../../utils/format';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Modal } from '../ui/Modal';

interface NotificationSheetProps {
  open: boolean;
  onClose: () => void;
  notifications: BookingNotificationItem[];
  onMarkAllRead: () => void;
  onClear: () => void;
  onSelectBooking: () => void;
}

export function NotificationSheet({
  open,
  onClose,
  notifications,
  onMarkAllRead,
  onClear,
  onSelectBooking,
}: NotificationSheetProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notifikasi Pesanan Baru"
      subtitle="Pembaruan langsung melalui Supabase Realtime"
    >
      {notifications.length === 0 ? (
        <div className="space-y-3">
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="Belum ada notifikasi baru"
            description="Pesanan baru yang masuk ke database akan muncul otomatis beserta popup dan suara notifikasi orderan masuk."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => void orderAlertService.testVoiceAlert()}
                icon={<Volume2 className="h-4 w-4" />}
              >
                Tes Suara Orderan
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onMarkAllRead}
              icon={<CheckCheck className="h-4 w-4" />}
            >
              Tandai Dibaca
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              icon={<Trash2 className="h-4 w-4" />}
            >
              Bersihkan
            </Button>
          </div>

          <div className="space-y-2.5">
            {notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectBooking();
                }}
                className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                  n.read
                    ? 'border-beige-200 bg-white'
                    : 'border-brown-400 bg-beige-100/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-brown-900">{n.title}</p>
                  {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brown-700" />}
                </div>
                <p className="mt-0.5 text-sm text-brown-700">{n.body}</p>
                <p className="mt-1.5 text-xs text-brown-400">{formatDateTimeIndo(n.createdAt)}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { supabase } from '../config/supabase';
import { orderAlertService } from '../services/orderAlertService';
import type { Booking } from '../types/database';
import { formatDateShortIndo, formatTimeShort } from '../utils/format';

export interface BookingNotificationItem {
  id: string;
  bookingId: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export function useRealtimeBookings(
  enabled: boolean,
  accessToken?: string,
  onChange?: () => void,
  onIncomingOrder?: (booking: Booking) => void
) {
  const [notifications, setNotifications] = useState<BookingNotificationItem[]>([]);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const onChangeRef = useRef(onChange);
  const onIncomingRef = useRef(onIncomingOrder);
  onChangeRef.current = onChange;
  onIncomingRef.current = onIncomingOrder;

  const alertedIdsRef = useRef<Set<string>>(new Set());
  const seededSnapshotRef = useRef(false);
  const lastSignatureRef = useRef<string>('');

  const handleNewPendingBooking = useCallback((b: Booking) => {
    if (!b?.id || alertedIdsRef.current.has(b.id)) return;
    alertedIdsRef.current.add(b.id);

    const item: BookingNotificationItem = {
      id: `notif-${b.id}-${Date.now()}`,
      bookingId: b.id,
      title: `Orderan Masuk: ${b.customer_name}`,
      body: `${b.service_name} • ${formatDateShortIndo(b.booking_date)} ${formatTimeShort(
        b.start_time
      )}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [item, ...prev].slice(0, 30));

    if (b.status === 'pending') {
      void orderAlertService.triggerIncomingOrderAlert(b);
      onIncomingRef.current?.(b);
    }
  }, []);

  const syncLatestBookings = useCallback(async () => {
    if (!enabled || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*, transaction:transactions(*)')
        .order('updated_at', { ascending: false })
        .limit(25);

      if (error || !data) return;

      const list = data as Booking[];
      const signature = list
        .map((b) => `${b.id}:${b.status}:${b.updated_at}:${b.transaction?.payment_status ?? ''}`)
        .join('|');

      if (!seededSnapshotRef.current) {
        for (const b of list) {
          alertedIdsRef.current.add(b.id);
        }
        lastSignatureRef.current = signature;
        seededSnapshotRef.current = true;
        return;
      }

      if (signature !== lastSignatureRef.current) {
        lastSignatureRef.current = signature;
        onChangeRef.current?.();
      }

      for (const b of list) {
        if (b.status === 'pending' && !alertedIdsRef.current.has(b.id)) {
          handleNewPendingBooking(b);
        }
      }
    } catch {
      // ignore transient network errors
    }
  }, [enabled, handleNewPendingBooking]);

  useEffect(() => {
    if (!enabled || !supabase) {
      setRealtimeConnected(false);
      seededSnapshotRef.current = false;
      alertedIdsRef.current.clear();
      return;
    }

    if (accessToken) {
      void supabase.realtime.setAuth(accessToken);
    }

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connectChannel = () => {
      if (disposed || !supabase) return;
      if (channel) {
        void supabase.removeChannel(channel);
      }

      channel = supabase
        .channel(`homecare-admin-live-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'bookings' },
          (payload) => {
            const b = payload.new as Booking;
            handleNewPendingBooking(b);
            void syncLatestBookings();
            onChangeRef.current?.();
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'bookings' },
          () => {
            void syncLatestBookings();
            onChangeRef.current?.();
          }
        )
        .on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table: 'bookings' },
          () => {
            void syncLatestBookings();
            onChangeRef.current?.();
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'transactions' },
          () => {
            onChangeRef.current?.();
          }
        )
        .subscribe((status) => {
          if (disposed) return;
          if (status === 'SUBSCRIBED') {
            setRealtimeConnected(true);
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            setRealtimeConnected(false);
            if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
            reconnectTimer = window.setTimeout(() => {
              if (!disposed) connectChannel();
            }, 3000);
          }
        });
    };

    void syncLatestBookings();
    connectChannel();

    // Fallback sinkronisasi ringan tiap 6 detik agar perubahan tetap realtime walau WebSocket terputus
    const pollInterval = window.setInterval(() => {
      void syncLatestBookings();
    }, 6000);

    // Sinkronkan langsung saat aplikasi kembali dibuka dari background
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncLatestBookings();
        onChangeRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const appListenerPromise = Capacitor.isNativePlatform()
      ? CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            if (accessToken && supabase) {
              void supabase.realtime.setAuth(accessToken);
            }
            void syncLatestBookings();
            onChangeRef.current?.();
          }
        })
      : null;

    const nativeOrderListenerPromise = orderAlertService.addOrderDetectedListener(() => {
      void syncLatestBookings();
      onChangeRef.current?.();
    });

    return () => {
      disposed = true;
      setRealtimeConnected(false);
      window.clearInterval(pollInterval);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      void appListenerPromise?.then((h) => h.remove());
      void nativeOrderListenerPromise.then((h) => h.remove());
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [enabled, accessToken, handleNewPendingBooking, syncLatestBookings]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  return {
    notifications,
    unreadCount,
    realtimeConnected,
    markAllRead,
    clearNotifications,
  };
}

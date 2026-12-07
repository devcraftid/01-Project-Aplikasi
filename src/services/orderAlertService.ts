import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { env } from '../config/env';
import type { Booking } from '../types/database';
import { formatDateShortIndo, formatRupiah, formatTimeShort } from '../utils/format';

interface OrderAlertNativePlugin {
  notifyIncomingOrder(options: {
    bookingId?: string;
    title: string;
    body: string;
    spokenText: string;
    repeatCount?: number;
  }): Promise<{ triggered: boolean }>;
  stopAlert(): Promise<void>;
  startBackgroundMonitor(options: {
    supabaseUrl: string;
    supabaseAnonKey: string;
    accessToken: string;
    refreshToken: string;
  }): Promise<{ started?: boolean }>;
  stopBackgroundMonitor(): Promise<void>;
  isIgnoringBatteryOptimizations(): Promise<{ ignoring: boolean }>;
  requestIgnoreBatteryOptimizations(): Promise<void>;
  addListener(
    eventName: 'orderDetected',
    listenerFunc: (data: { bookingId?: string }) => void
  ): Promise<PluginListenerHandle>;
}

const OrderAlertNative = registerPlugin<OrderAlertNativePlugin>('OrderAlert');

let webRepeatTimer: number | null = null;

function playWebChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.13;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.24, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // Abaikan jika browser memblokir autoplay audio sebelum interaksi pengguna
  }
}

function speakWebIndonesian(spokenText: string, repeatCount = 2) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = 'id-ID';
    utter.rate = 1.0;
    utter.pitch = 1.02;
    window.speechSynthesis.speak(utter);

    if (repeatCount > 1) {
      webRepeatTimer = window.setTimeout(() => {
        try {
          const second = new SpeechSynthesisUtterance(spokenText);
          second.lang = 'id-ID';
          second.rate = 1.0;
          window.speechSynthesis.speak(second);
        } catch {
          // ignore
        }
      }, 4500);
    }
  } catch {
    // ignore
  }
}

export const orderAlertService = {
  buildSpokenMessage(booking: Pick<Booking, 'customer_name' | 'service_name' | 'start_time'>): string {
    return `Orderan masuk! Orderan masuk dari ${booking.customer_name}, layanan ${
      booking.service_name
    }, pukul ${formatTimeShort(booking.start_time)}.`;
  },

  async startBackgroundMonitor(accessToken: string, refreshToken: string) {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    if (!env.supabaseUrl || !env.supabaseAnonKey || !accessToken) return;
    try {
      await OrderAlertNative.startBackgroundMonitor({
        supabaseUrl: env.supabaseUrl,
        supabaseAnonKey: env.supabaseAnonKey,
        accessToken,
        refreshToken: refreshToken || '',
      });
    } catch {
      // ignore
    }
  },

  async stopBackgroundMonitor() {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    try {
      await OrderAlertNative.stopBackgroundMonitor();
    } catch {
      // ignore
    }
  },

  async isIgnoringBatteryOptimizations(): Promise<boolean> {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return true;
    try {
      const res = await OrderAlertNative.isIgnoringBatteryOptimizations();
      return Boolean(res?.ignoring);
    } catch {
      return true;
    }
  },

  async requestIgnoreBatteryOptimizations() {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
    try {
      await OrderAlertNative.requestIgnoreBatteryOptimizations();
    } catch {
      // ignore
    }
  },

  async triggerIncomingOrderAlert(booking: Booking) {
    const title = `Orderan Masuk! • ${booking.customer_name}`;
    const body = `${booking.service_name} (${formatRupiah(
      booking.service_price
    )}) • ${formatDateShortIndo(booking.booking_date)} ${formatTimeShort(booking.start_time)}`;
    const spokenText = this.buildSpokenMessage(booking);

    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      try {
        await OrderAlertNative.notifyIncomingOrder({
          bookingId: booking.id,
          title,
          body,
          spokenText,
          repeatCount: 2,
        });
        return;
      } catch {
        // Fallback ke web audio + TTS jika plugin gagal
      }
    }

    playWebChime();
    speakWebIndonesian(spokenText, 2);
  },

  async testVoiceAlert() {
    const title = 'Orderan Masuk! • Ibu Sari';
    const body = 'Pijat Relaksasi Full Body (Rp 150.000) • Hari Ini 14:00';
    const spokenText =
      'Orderan masuk! Orderan masuk dari Ibu Sari, layanan Pijat Relaksasi, pukul 14:00.';

    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      try {
        await OrderAlertNative.notifyIncomingOrder({
          title,
          body,
          spokenText,
          repeatCount: 1,
        });
        return;
      } catch {
        // fallback
      }
    }

    playWebChime();
    speakWebIndonesian(spokenText, 1);
  },

  async stopAlert() {
    if (webRepeatTimer !== null) {
      window.clearTimeout(webRepeatTimer);
      webRepeatTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      try {
        await OrderAlertNative.stopAlert();
      } catch {
        // ignore
      }
    }
  },

  addOrderDetectedListener(callback: (bookingId?: string) => void) {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return Promise.resolve({ remove: async () => {} });
    }
    return OrderAlertNative.addListener('orderDetected', (data) => {
      callback(data?.bookingId);
    });
  },
};

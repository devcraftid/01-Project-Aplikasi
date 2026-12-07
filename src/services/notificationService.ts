import { Capacitor, registerPlugin } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { supabase } from '../config/supabase';

interface FirebaseStatusPlugin {
  isConfigured(): Promise<{ configured: boolean }>;
}

const FirebaseStatus = registerPlugin<FirebaseStatusPlugin>('FirebaseStatus');

export interface NotificationInitResult {
  supported: boolean;
  permission: 'granted' | 'denied' | 'prompt';
  token: string | null;
  note?: string;
}

export const notificationService = {
  async registerAndroidPush(userId: string): Promise<NotificationInitResult> {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return {
        supported: false,
        permission: 'prompt',
        token: null,
        note: 'Notifikasi push Android FCM aktif saat dijalankan pada perangkat Android.',
      };
    }

    try {
      // Minta izin notifikasi Android 13+ terlebih dahulu (dibutuhkan juga untuk notifikasi suara orderan masuk)
      let permStatus = await PushNotifications.checkPermissions();
      if (permStatus.receive === 'prompt') {
        permStatus = await PushNotifications.requestPermissions();
      }

      if (permStatus.receive !== 'granted') {
        return {
          supported: true,
          permission: 'denied',
          token: null,
          note: 'Izin notifikasi belum diberikan oleh pengguna.',
        };
      }

      const fbStatus = await FirebaseStatus.isConfigured().catch(() => ({ configured: false }));
      if (!fbStatus.configured) {
        return {
          supported: true,
          permission: 'granted',
          token: null,
          note: 'Izin notifikasi lokal aktif. Untuk FCM latar belakang, tambahkan android/app/google-services.json.',
        };
      }

      await PushNotifications.createChannel({
        id: 'homecare_bookings',
        name: 'Pesanan Baru HomeCare',
        description: 'Notifikasi pesanan pijat homecare masuk dan pembaruan jadwal',
        importance: 5,
        visibility: 1,
        vibration: true,
      });

      return await new Promise<NotificationInitResult>((resolve) => {
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve({
              supported: true,
              permission: 'granted',
              token: null,
              note: 'Token FCM belum diterima. Periksa koneksi dan konfigurasi Firebase.',
            });
          }
        }, 4000);

        PushNotifications.addListener('registration', async (token) => {
          if (supabase && userId) {
            await supabase.from('fcm_tokens').upsert(
              {
                user_id: userId,
                token: token.value,
                platform: 'android',
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'token' }
            );
          }
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve({
              supported: true,
              permission: 'granted',
              token: token.value,
            });
          }
        });

        PushNotifications.addListener('registrationError', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve({
              supported: true,
              permission: 'granted',
              token: null,
              note: 'Registrasi token FCM gagal. Periksa google-services.json.',
            });
          }
        });

        PushNotifications.register().catch(() => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            resolve({
              supported: true,
              permission: 'granted',
              token: null,
              note: 'Layanan FCM tidak aktif di build ini.',
            });
          }
        });
      });
    } catch {
      return {
        supported: false,
        permission: 'prompt',
        token: null,
        note: 'Plugin notifikasi tidak tersedia.',
      };
    }
  },
};

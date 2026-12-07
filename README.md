# HomeCare Admin

Aplikasi Android manajemen bisnis **Homecare Massage (Single-Therapist)** menggunakan React.js, TypeScript, Vite, Tailwind CSS, Lucide React, Capacitor Android, dan Supabase.

## Struktur Folder

- `src/config/` — Konfigurasi environment & client Supabase (hanya `VITE_SUPABASE_ANON_KEY`, tanpa service role key).
- `src/types/` — Definisi tipe TypeScript untuk seluruh entitas database.
- `src/utils/` — Helper format Rupiah, tanggal Indonesia, WhatsApp, dan validasi jadwal anti-bentrok.
- `src/services/` — Layer akses data Supabase (Auth, Dashboard, Bookings, Schedule, Transactions, Services, Settings, FCM Notifications).
- `src/hooks/` — React hooks (`useAuth`, `useToast`, `useRealtimeBookings`, `useAsyncData`).
- `src/components/` — Komponen UI reusable dan modal fitur.
- `src/pages/` — 6 modul utama + halaman login admin.
- `supabase/schema.sql` — Skema PostgreSQL lengkap, RLS, Storage bucket, fungsi anti-bentrok, dan Realtime.
- `android/` — Proyek native Capacitor Android (siap dibuka di Android Studio).

## Langkah Setup Supabase

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor**, salin seluruh isi `supabase/schema.sql`, lalu jalankan (**Run**).
3. Buka **Authentication -> Users**, buat akun admin (email & password).
   - Saat login pertama kali melalui aplikasi, akun pertama otomatis terdaftar ke tabel `admin_users` melalui fungsi `claim_initial_admin`.
4. Salin `.env.example` menjadi `.env`, lalu isi:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

## Push Notification Android (Firebase Cloud Messaging)

1. Buat proyek di Firebase Console dan tambahkan aplikasi Android dengan Package Name `com.homecare.admin`.
2. Unduh `google-services.json` dan letakkan di `android/app/google-services.json`.
3. Saat admin login di perangkat Android, token FCM otomatis disimpan ke tabel `fcm_tokens` di Supabase.

## Build & Android Studio

```bash
# 1. Install dependencies
npm install

# 2. Build web & sinkronisasi ke Capacitor Android
npm run cap:sync

# 3. Buka proyek di Android Studio (folder android/)
npm run cap:open
```

Untuk build APK Release melalui CLI:

```bash
cd android
./gradlew assembleRelease
```

Hasil APK berada di `android/app/build/outputs/apk/release/`.

# HomeCare Admin & Website Booking Pelanggan

Aplikasi Android manajemen bisnis **Homecare Massage (Single-Therapist)** menggunakan React.js, TypeScript, Vite, Tailwind CSS, Lucide React, Capacitor Android, dan Supabase, lengkap dengan **Website Booking Pelanggan** (`customer-web/`).

## Download APK Android

- **APK Siap Pasang (Debug Signed — langsung install di HP Android):**
  👉 [**Download HomeCareAdmin.apk**](./releases/HomeCareAdmin.apk) ([Direct Download](https://github.com/devcraftid/01-Project-Aplikasi/raw/main/releases/HomeCareAdmin.apk))
- **APK Release (Unsigned — untuk ditandatangani dengan keystore rilis / Play Store):**
  👉 [**Download HomeCareAdmin-release-unsigned.apk**](./releases/HomeCareAdmin-release-unsigned.apk) ([Direct Download](https://github.com/devcraftid/01-Project-Aplikasi/raw/main/releases/HomeCareAdmin-release-unsigned.apk))

> **Catatan Instalasi di Android:**
> 1. Unduh file `HomeCareAdmin.apk` di HP Android, lalu buka untuk menginstal (aktifkan *Izinkan instalasi dari sumber tidak dikenal* jika diminta).
> 2. Setelah login admin, izinkan **Notifikasi** dan aktifkan mode **Tanpa Batasan Baterai (Unrestricted)** agar notifikasi suara orderan masuk tetap berjalan di latar belakang.

## Struktur Folder

- `src/` — Kode sumber aplikasi Android **HomeCare Admin** (Dashboard, Pesanan + Peta GPS, Jadwal Anti-Bentrok, Transaksi, Layanan, Pengaturan, serta Notifikasi Suara Orderan Masuk).
- `customer-web/` — Website booking pelanggan terpisah (pemilihan layanan, jadwal anti-bentrok, **wajib titik lokasi GPS**, dan lacak status pesanan).
- `supabase/` — Skema PostgreSQL lengkap (`schema.sql`), RLS, Storage bucket `service-images`, fungsi anti-bentrok, RPC booking pelanggan, dan Realtime.
- `android/` — Proyek native Capacitor Android (termasuk `OrderMonitorService`, `OrderCheckJobService`, `OrderCheckReceiver`, dan `OrderAlertPlugin`).
- `releases/` — File APK hasil build siap unduh.

## Langkah Setup Supabase

1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor**, salin seluruh isi `supabase/schema.sql`, lalu jalankan (**Run**).
3. Buka **Authentication -> Users**, buat akun admin (email & password).
   - Saat login pertama kali melalui aplikasi, akun pertama otomatis terdaftar ke tabel `admin_users` melalui fungsi `claim_initial_admin`.
4. Salin `.env.example` menjadi `.env` (dan `customer-web/.env.example` menjadi `customer-web/.env`), lalu isi:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

## Menjalankan Website Booking Pelanggan

```bash
cd customer-web
npm install
npm run dev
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

# 3. Buka proyek di Android Studio (atau langsung buka root folder di Android Studio)
npm run cap:open
```

Untuk build APK Release melalui CLI:

```bash
./gradlew :app:assembleRelease
```

Hasil APK berada di `android/app/build/outputs/apk/release/`.

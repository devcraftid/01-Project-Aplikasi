-- ============================================================================
-- HomeCare Admin (Single-Therapist Homecare Massage) - Supabase SQL Schema
-- ============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor.
-- Script ini aman dijalankan ulang (idempotent di sebagian besar objek).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tabel Admin Users (Single-Therapist Access Control)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL DEFAULT 'Terapis Utama',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Fungsi cek apakah user login adalah admin terdaftar
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

-- Fungsi untuk mendaftarkan admin pertama kali secara aman jika tabel admin_users masih kosong
CREATE OR REPLACE FUNCTION public.claim_initial_admin(p_full_name text DEFAULT 'Admin Terapis')
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_email text;
  v_count integer;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Harus login terlebih dahulu';
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.admin_users;
  IF v_count > 0 THEN
    -- Jika sudah ada admin, hanya kembalikan true jika user ini memang admin tersebut
    RETURN EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = v_uid);
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;

  INSERT INTO public.admin_users (user_id, email, full_name)
  VALUES (v_uid, COALESCE(v_email, 'admin@homecare.local'), COALESCE(NULLIF(trim(p_full_name), ''), 'Admin Terapis'))
  ON CONFLICT (user_id) DO NOTHING;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Profil Usaha & Pengaturan Operasional (Single Row)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.business_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text NOT NULL DEFAULT 'HomeCare Massage',
  therapist_name text NOT NULL DEFAULT '',
  whatsapp_number text NOT NULL DEFAULT '',
  service_areas text[] NOT NULL DEFAULT '{}',
  address text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  booking_buffer_minutes integer NOT NULL DEFAULT 30 CHECK (booking_buffer_minutes >= 0 AND booking_buffer_minutes <= 180),
  booking_web_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Layanan Pijat (Services)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_minutes integer NOT NULL CHECK (duration_minutes >= 15 AND duration_minutes <= 480),
  price numeric(12, 0) NOT NULL CHECK (price >= 0),
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Jam Operasional (0 = Minggu, 1 = Senin, ..., 6 = Sabtu)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.operating_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week smallint NOT NULL UNIQUE CHECK (day_of_week >= 0 AND day_of_week <= 6),
  is_open boolean NOT NULL DEFAULT true,
  open_time time NOT NULL DEFAULT '08:00:00',
  close_time time NOT NULL DEFAULT '20:00:00',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT operating_hours_valid_range CHECK (close_time > open_time)
);

-- Inisialisasi jadwal default Senin-Minggu (pengaturan sistem dasar)
INSERT INTO public.operating_hours (day_of_week, is_open, open_time, close_time)
VALUES
  (0, false, '09:00:00', '18:00:00'),
  (1, true,  '08:00:00', '20:00:00'),
  (2, true,  '08:00:00', '20:00:00'),
  (3, true,  '08:00:00', '20:00:00'),
  (4, true,  '08:00:00', '20:00:00'),
  (5, true,  '08:00:00', '20:00:00'),
  (6, true,  '08:00:00', '20:00:00')
ON CONFLICT (day_of_week) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Hari Libur (Holidays)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date date NOT NULL UNIQUE,
  reason text NOT NULL DEFAULT 'Hari Libur',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. Waktu Istirahat / Blokir Slot (Break Times)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.break_times (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Waktu Istirahat',
  is_recurring boolean NOT NULL DEFAULT true,
  day_of_week smallint CHECK (day_of_week >= 0 AND day_of_week <= 6),
  specific_date date,
  start_time time NOT NULL,
  end_time time NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT break_times_valid_range CHECK (end_time > start_time)
);

-- ----------------------------------------------------------------------------
-- 7. Pesanan / Booking Pelanggan
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_whatsapp text NOT NULL,
  customer_address text NOT NULL,
  customer_notes text NOT NULL DEFAULT '',
  customer_latitude double precision,
  customer_longitude double precision,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  service_name text NOT NULL,
  service_price numeric(12, 0) NOT NULL CHECK (service_price >= 0),
  service_duration_minutes integer NOT NULL CHECK (service_duration_minutes > 0),
  booking_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'on_the_way', 'in_progress', 'completed', 'rejected', 'cancelled')
  ),
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookings_valid_time CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_bookings_date_status ON public.bookings (booking_date, status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON public.bookings (created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. Transaksi Pembayaran
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount numeric(12, 0) NOT NULL CHECK (amount >= 0),
  payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'transfer')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
  paid_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_status_date ON public.transactions (payment_status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. Token FCM Push Notification Android
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fcm_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'android',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 10. Trigger Updated At Otomatis
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_business_settings_updated ON public.business_settings;
CREATE TRIGGER trg_business_settings_updated
BEFORE UPDATE ON public.business_settings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_services_updated ON public.services;
CREATE TRIGGER trg_services_updated
BEFORE UPDATE ON public.services
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_operating_hours_updated ON public.operating_hours;
CREATE TRIGGER trg_operating_hours_updated
BEFORE UPDATE ON public.operating_hours
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated ON public.bookings;
CREATE TRIGGER trg_bookings_updated
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_transactions_updated ON public.transactions;
CREATE TRIGGER trg_transactions_updated
BEFORE UPDATE ON public.transactions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. Pencegahan Jadwal Bentrok (Single-Therapist Validation & Trigger)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_booking_conflict(
  p_booking_date date,
  p_start_time time,
  p_end_time time,
  p_exclude_booking_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dow smallint;
  v_holiday_reason text;
  v_op_hours public.operating_hours%ROWTYPE;
  v_break_title text;
  v_buffer_mins integer := 30;
  v_conflict_code text;
  v_conflict_customer text;
  v_conflict_start time;
  v_conflict_end time;
BEGIN
  IF p_end_time <= p_start_time THEN
    RETURN jsonb_build_object('conflict', true, 'reason', 'Jam selesai harus lebih akhir dari jam mulai.');
  END IF;

  -- 1. Cek Hari Libur
  SELECT reason INTO v_holiday_reason
  FROM public.holidays
  WHERE holiday_date = p_booking_date
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'conflict', true,
      'reason', format('Tanggal %s adalah hari libur (%s).', to_char(p_booking_date, 'DD/MM/YYYY'), v_holiday_reason)
    );
  END IF;

  -- 2. Cek Jam Operasional
  v_dow := EXTRACT(DOW FROM p_booking_date)::smallint;
  SELECT * INTO v_op_hours
  FROM public.operating_hours
  WHERE day_of_week = v_dow;

  IF FOUND THEN
    IF NOT v_op_hours.is_open THEN
      RETURN jsonb_build_object('conflict', true, 'reason', 'Layanan tutup pada hari tersebut sesuai jam operasional.');
    END IF;

    IF p_start_time < v_op_hours.open_time OR p_end_time > v_op_hours.close_time THEN
      RETURN jsonb_build_object(
        'conflict', true,
        'reason', format('Di luar jam operasional (%s - %s).', to_char(v_op_hours.open_time, 'HH24:MI'), to_char(v_op_hours.close_time, 'HH24:MI'))
      );
    END IF;
  END IF;

  -- 3. Cek Waktu Istirahat
  SELECT title INTO v_break_title
  FROM public.break_times
  WHERE is_active = true
    AND (
      (is_recurring = true AND (day_of_week IS NULL OR day_of_week = v_dow))
      OR
      (is_recurring = false AND specific_date = p_booking_date)
    )
    AND p_start_time < end_time
    AND p_end_time > start_time
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'conflict', true,
      'reason', format('Bentrok dengan waktu istirahat "%s".', v_break_title)
    );
  END IF;

  -- 4. Ambil jeda perjalanan/persiapan antar pesanan (buffer)
  SELECT COALESCE(booking_buffer_minutes, 30) INTO v_buffer_mins
  FROM public.business_settings
  LIMIT 1;

  -- 5. Cek Jadwal Pesanan Aktif Lainnya (Single Therapist!)
  SELECT booking_code, customer_name, start_time, end_time
  INTO v_conflict_code, v_conflict_customer, v_conflict_start, v_conflict_end
  FROM public.bookings
  WHERE booking_date = p_booking_date
    AND status IN ('confirmed', 'on_the_way', 'in_progress')
    AND (p_exclude_booking_id IS NULL OR id <> p_exclude_booking_id)
    AND p_start_time < (end_time + make_interval(mins => v_buffer_mins))
    AND (p_end_time + make_interval(mins => v_buffer_mins)) > start_time
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'conflict', true,
      'reason', format(
        'Bentrok dengan pesanan %s (%s, %s - %s, termasuk jeda %s menit).',
        v_conflict_code,
        v_conflict_customer,
        to_char(v_conflict_start, 'HH24:MI'),
        to_char(v_conflict_end, 'HH24:MI'),
        v_buffer_mins
      )
    );
  END IF;

  RETURN jsonb_build_object('conflict', false, 'reason', NULL);
END;
$$;

-- Trigger otomatis mencegah double-booking saat status dikonfirmasi/berlangsung
CREATE OR REPLACE FUNCTION public.enforce_single_therapist_booking()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_check jsonb;
BEGIN
  IF NEW.status IN ('confirmed', 'on_the_way', 'in_progress') THEN
    v_check := public.check_booking_conflict(NEW.booking_date, NEW.start_time, NEW.end_time, NEW.id);
    IF (v_check ->> 'conflict')::boolean = true THEN
      RAISE EXCEPTION '%', (v_check ->> 'reason');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_single_therapist_booking ON public.bookings;
CREATE TRIGGER trg_enforce_single_therapist_booking
BEFORE INSERT OR UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.enforce_single_therapist_booking();

-- ----------------------------------------------------------------------------
-- 12. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operating_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.break_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;

-- Policies untuk admin_users
DROP POLICY IF EXISTS "Admin dapat membaca data admin" ON public.admin_users;
CREATE POLICY "Admin dapat membaca data admin"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin dapat memperbarui profil admin" ON public.admin_users;
CREATE POLICY "Admin dapat memperbarui profil admin"
  ON public.admin_users FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Policies untuk business_settings
DROP POLICY IF EXISTS "Admin kelola business_settings" ON public.business_settings;
CREATE POLICY "Admin kelola business_settings"
  ON public.business_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk services
DROP POLICY IF EXISTS "Admin kelola services" ON public.services;
CREATE POLICY "Admin kelola services"
  ON public.services FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk operating_hours
DROP POLICY IF EXISTS "Admin kelola operating_hours" ON public.operating_hours;
CREATE POLICY "Admin kelola operating_hours"
  ON public.operating_hours FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk holidays
DROP POLICY IF EXISTS "Admin kelola holidays" ON public.holidays;
CREATE POLICY "Admin kelola holidays"
  ON public.holidays FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk break_times
DROP POLICY IF EXISTS "Admin kelola break_times" ON public.break_times;
CREATE POLICY "Admin kelola break_times"
  ON public.break_times FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk bookings
DROP POLICY IF EXISTS "Admin kelola bookings" ON public.bookings;
CREATE POLICY "Admin kelola bookings"
  ON public.bookings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk transactions
DROP POLICY IF EXISTS "Admin kelola transactions" ON public.transactions;
CREATE POLICY "Admin kelola transactions"
  ON public.transactions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies untuk fcm_tokens
DROP POLICY IF EXISTS "Admin kelola fcm_tokens" ON public.fcm_tokens;
CREATE POLICY "Admin kelola fcm_tokens"
  ON public.fcm_tokens FOR ALL
  TO authenticated
  USING (public.is_admin() AND user_id = auth.uid())
  WITH CHECK (public.is_admin() AND user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 13. Storage Bucket untuk Foto Layanan
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('service-images', 'service-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Publik baca foto layanan" ON storage.objects;
CREATE POLICY "Publik baca foto layanan"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'service-images');

DROP POLICY IF EXISTS "Admin upload foto layanan" ON storage.objects;
CREATE POLICY "Admin upload foto layanan"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'service-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admin update foto layanan" ON storage.objects;
CREATE POLICY "Admin update foto layanan"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'service-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admin hapus foto layanan" ON storage.objects;
CREATE POLICY "Admin hapus foto layanan"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'service-images' AND public.is_admin());

-- ----------------------------------------------------------------------------
-- 14. Supabase Realtime
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 15. Akses Publik & RPC untuk Website Booking Pelanggan
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Publik baca business_settings" ON public.business_settings;
CREATE POLICY "Publik baca business_settings"
  ON public.business_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Publik baca layanan aktif" ON public.services;
CREATE POLICY "Publik baca layanan aktif"
  ON public.services FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "Publik baca operating_hours" ON public.operating_hours;
CREATE POLICY "Publik baca operating_hours"
  ON public.operating_hours FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Publik baca holidays" ON public.holidays;
CREATE POLICY "Publik baca holidays"
  ON public.holidays FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Publik baca break_times aktif" ON public.break_times;
CREATE POLICY "Publik baca break_times aktif"
  ON public.break_times FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE OR REPLACE FUNCTION public.get_busy_slots(p_booking_date date)
RETURNS TABLE(start_time time, end_time time)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.start_time, b.end_time
  FROM public.bookings b
  WHERE b.booking_date = p_booking_date
    AND b.status IN ('pending', 'confirmed', 'on_the_way', 'in_progress')
  ORDER BY b.start_time ASC;
$$;

REVOKE ALL ON FUNCTION public.get_busy_slots(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_busy_slots(date) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.submit_customer_booking(text, text, text, text, uuid, date, time, text);

CREATE OR REPLACE FUNCTION public.submit_customer_booking(
  p_customer_name text,
  p_customer_whatsapp text,
  p_customer_address text,
  p_customer_notes text,
  p_service_id uuid,
  p_booking_date date,
  p_start_time time,
  p_payment_method text DEFAULT 'cash',
  p_customer_latitude double precision DEFAULT NULL,
  p_customer_longitude double precision DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
  v_end_time time;
  v_conflict jsonb;
  v_buffer_mins integer := 30;
  v_pending_conflict boolean := false;
  v_code text;
  v_booking public.bookings%ROWTYPE;
  v_method text;
BEGIN
  IF NULLIF(trim(p_customer_name), '') IS NULL THEN
    RAISE EXCEPTION 'Nama lengkap wajib diisi.';
  END IF;
  IF NULLIF(trim(p_customer_whatsapp), '') IS NULL THEN
    RAISE EXCEPTION 'Nomor WhatsApp wajib diisi.';
  END IF;
  IF NULLIF(trim(p_customer_address), '') IS NULL THEN
    RAISE EXCEPTION 'Alamat lengkap wajib diisi.';
  END IF;
  IF p_customer_latitude IS NULL OR p_customer_longitude IS NULL THEN
    RAISE EXCEPTION 'Titik lokasi GPS wajib diambil sebelum mengirim pesanan.';
  END IF;
  IF p_booking_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Tanggal booking tidak boleh di masa lalu.';
  END IF;

  v_method := CASE WHEN p_payment_method = 'transfer' THEN 'transfer' ELSE 'cash' END;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id AND is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Layanan yang dipilih tidak tersedia atau sudah nonaktif.';
  END IF;

  IF (EXTRACT(EPOCH FROM p_start_time) / 60 + v_service.duration_minutes) > (23 * 60 + 59) THEN
    RAISE EXCEPTION 'Durasi layanan melewati batas akhir hari.';
  END IF;

  v_end_time := (p_start_time + make_interval(mins => v_service.duration_minutes))::time;

  v_conflict := public.check_booking_conflict(p_booking_date, p_start_time, v_end_time, NULL);
  IF (v_conflict ->> 'conflict')::boolean = true THEN
    RAISE EXCEPTION '%', (v_conflict ->> 'reason');
  END IF;

  SELECT COALESCE(booking_buffer_minutes, 30) INTO v_buffer_mins
  FROM public.business_settings
  LIMIT 1;

  SELECT EXISTS (
    SELECT 1
    FROM public.bookings
    WHERE booking_date = p_booking_date
      AND status = 'pending'
      AND p_start_time < (end_time + make_interval(mins => v_buffer_mins))
      AND (v_end_time + make_interval(mins => v_buffer_mins)) > start_time
  ) INTO v_pending_conflict;

  IF v_pending_conflict THEN
    RAISE EXCEPTION 'Slot waktu ini baru saja dipesan pelanggan lain dan sedang menunggu konfirmasi. Silakan pilih jam lain.';
  END IF;

  v_code := 'HC-' || to_char(p_booking_date, 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));

  INSERT INTO public.bookings (
    booking_code,
    customer_name,
    customer_whatsapp,
    customer_address,
    customer_notes,
    customer_latitude,
    customer_longitude,
    service_id,
    service_name,
    service_price,
    service_duration_minutes,
    booking_date,
    start_time,
    end_time,
    status
  )
  VALUES (
    v_code,
    trim(p_customer_name),
    trim(p_customer_whatsapp),
    trim(p_customer_address),
    COALESCE(trim(p_customer_notes), ''),
    p_customer_latitude,
    p_customer_longitude,
    v_service.id,
    v_service.name,
    v_service.price,
    v_service.duration_minutes,
    p_booking_date,
    p_start_time,
    v_end_time,
    'pending'
  )
  RETURNING * INTO v_booking;

  INSERT INTO public.transactions (
    booking_id,
    amount,
    payment_method,
    payment_status,
    notes
  )
  VALUES (
    v_booking.id,
    v_service.price,
    v_method,
    'pending',
    format('Pembayaran %s (%s)', v_service.name, v_code)
  );

  RETURN jsonb_build_object(
    'id', v_booking.id,
    'booking_code', v_booking.booking_code,
    'status', v_booking.status,
    'booking_date', v_booking.booking_date,
    'start_time', v_booking.start_time,
    'end_time', v_booking.end_time,
    'service_name', v_booking.service_name,
    'service_price', v_booking.service_price,
    'service_duration_minutes', v_booking.service_duration_minutes,
    'payment_method', v_method
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_customer_booking(text, text, text, text, uuid, date, time, text, double precision, double precision) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_customer_booking(text, text, text, text, uuid, date, time, text, double precision, double precision) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.track_customer_booking(
  p_booking_code text,
  p_customer_whatsapp text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings%ROWTYPE;
  v_tx public.transactions%ROWTYPE;
  v_input_digits text;
  v_db_digits text;
BEGIN
  v_input_digits := regexp_replace(COALESCE(p_customer_whatsapp, ''), '\D', '', 'g');
  IF length(v_input_digits) < 6 THEN
    RAISE EXCEPTION 'Masukkan nomor WhatsApp yang valid.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE upper(booking_code) = upper(trim(COALESCE(p_booking_code, '')))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_db_digits := regexp_replace(v_booking.customer_whatsapp, '\D', '', 'g');
  IF right(v_db_digits, 6) <> right(v_input_digits, 6) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_tx
  FROM public.transactions
  WHERE booking_id = v_booking.id
  LIMIT 1;

  RETURN jsonb_build_object(
    'booking_code', v_booking.booking_code,
    'customer_name', v_booking.customer_name,
    'status', v_booking.status,
    'booking_date', v_booking.booking_date,
    'start_time', v_booking.start_time,
    'end_time', v_booking.end_time,
    'service_name', v_booking.service_name,
    'service_price', v_booking.service_price,
    'service_duration_minutes', v_booking.service_duration_minutes,
    'rejection_reason', v_booking.rejection_reason,
    'payment_method', COALESCE(v_tx.payment_method, 'cash'),
    'payment_status', COALESCE(v_tx.payment_status, 'pending')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.track_customer_booking(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_customer_booking(text, text) TO anon, authenticated;

-- ============================================================================
-- Migrasi Tambahan: Akses Publik & RPC untuk Website Booking Pelanggan
-- ============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor.
-- Aman dijalankan ulang (idempotent).
-- ============================================================================

-- 1. Izinkan pengunjung website (anon) membaca profil usaha, layanan aktif, & jadwal buka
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

-- 2. RPC: Ambil jam yang sudah terisi pada tanggal tertentu (tanpa data pribadi pelanggan)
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

-- 3. RPC: Submit pesanan baru dari website pelanggan (aman & anti-bentrok)
CREATE OR REPLACE FUNCTION public.submit_customer_booking(
  p_customer_name text,
  p_customer_whatsapp text,
  p_customer_address text,
  p_customer_notes text,
  p_service_id uuid,
  p_booking_date date,
  p_start_time time,
  p_payment_method text DEFAULT 'cash'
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

  -- Pastikan jam selesai tidak melewati 23:59
  IF (EXTRACT(EPOCH FROM p_start_time) / 60 + v_service.duration_minutes) > (23 * 60 + 59) THEN
    RAISE EXCEPTION 'Durasi layanan melewati batas akhir hari.';
  END IF;

  v_end_time := (p_start_time + make_interval(mins => v_service.duration_minutes))::time;

  -- Cek libur, jam operasional, istirahat, dan jadwal terkonfirmasi
  v_conflict := public.check_booking_conflict(p_booking_date, p_start_time, v_end_time, NULL);
  IF (v_conflict ->> 'conflict')::boolean = true THEN
    RAISE EXCEPTION '%', (v_conflict ->> 'reason');
  END IF;

  -- Cek juga antrean pending yang overlap agar slot tidak dipesan ganda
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

REVOKE ALL ON FUNCTION public.submit_customer_booking(text, text, text, text, uuid, date, time, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_customer_booking(text, text, text, text, uuid, date, time, text) TO anon, authenticated;

-- 4. RPC: Lacak status pesanan pelanggan menggunakan kode booking + nomor WhatsApp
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

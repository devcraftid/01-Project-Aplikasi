-- ============================================================================
-- Migrasi Tambahan: Koordinat GPS Pelanggan & URL Website Booking di Pengaturan
-- ============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor.
-- Aman dijalankan ulang (idempotent).
-- ============================================================================

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS customer_latitude double precision,
  ADD COLUMN IF NOT EXISTS customer_longitude double precision;

ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS booking_web_url text NOT NULL DEFAULT '';

-- Perbarui RPC submit_customer_booking agar menerima koordinat GPS (opsional)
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

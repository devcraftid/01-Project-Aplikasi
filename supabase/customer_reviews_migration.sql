-- ============================================================================
-- Migrasi Tambahan: Rating & Ulasan Pelanggan (Wajib Verifikasi Kode Booking)
-- ============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor.
-- Aman dijalankan ulang (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  booking_code text NOT NULL,
  customer_name text NOT NULL,
  service_name text NOT NULL,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  is_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_visible_created
  ON public.customer_reviews (is_visible, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_reviews_booking_code
  ON public.customer_reviews (upper(booking_code));

DROP TRIGGER IF EXISTS trg_customer_reviews_updated ON public.customer_reviews;
CREATE TRIGGER trg_customer_reviews_updated
BEFORE UPDATE ON public.customer_reviews
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Publik baca customer_reviews tampil" ON public.customer_reviews;
CREATE POLICY "Publik baca customer_reviews tampil"
  ON public.customer_reviews FOR SELECT
  TO anon, authenticated
  USING (is_visible = true);

DROP POLICY IF EXISTS "Admin kelola customer_reviews" ON public.customer_reviews;
CREATE POLICY "Admin kelola customer_reviews"
  ON public.customer_reviews FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_reviews;
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

-- RPC publik untuk mengirim rating & ulasan wajib menggunakan kode booking valid
CREATE OR REPLACE FUNCTION public.submit_booking_review(
  p_booking_code text,
  p_rating integer,
  p_comment text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
  v_booking public.bookings%ROWTYPE;
  v_review public.customer_reviews%ROWTYPE;
BEGIN
  v_code := upper(trim(COALESCE(p_booking_code, '')));
  IF v_code = '' THEN
    RAISE EXCEPTION 'Kode booking wajib diisi untuk memberikan rating dan ulasan.';
  END IF;

  IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Skor rating harus bernilai antara 1 sampai 5.';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE upper(booking_code) = v_code
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kode booking "%" tidak ditemukan. Pastikan penulisan sesuai bukti pemesanan Anda.', v_code;
  END IF;

  IF v_booking.status IN ('rejected', 'cancelled') THEN
    RAISE EXCEPTION 'Pesanan dengan status dibatalkan atau ditolak tidak dapat diberikan ulasan.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.customer_reviews WHERE booking_id = v_booking.id) THEN
    RAISE EXCEPTION 'Kode booking "%" sudah pernah digunakan untuk memberikan ulasan.', v_booking.booking_code;
  END IF;

  INSERT INTO public.customer_reviews (
    booking_id,
    booking_code,
    customer_name,
    service_name,
    rating,
    comment,
    is_visible
  )
  VALUES (
    v_booking.id,
    v_booking.booking_code,
    v_booking.customer_name,
    v_booking.service_name,
    p_rating::smallint,
    left(COALESCE(trim(p_comment), ''), 600),
    true
  )
  RETURNING * INTO v_review;

  RETURN jsonb_build_object(
    'id', v_review.id,
    'booking_code', v_review.booking_code,
    'customer_name', v_review.customer_name,
    'service_name', v_review.service_name,
    'rating', v_review.rating,
    'comment', v_review.comment,
    'created_at', v_review.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_booking_review(text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_booking_review(text, integer, text) TO anon, authenticated;

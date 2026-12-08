import { requireSupabase } from '../config/supabase';
import type {
  BreakTime,
  BusinessProfile,
  BusySlot,
  CustomerReview,
  Holiday,
  OperatingHour,
  PaymentMethod,
  ServiceCatalogItem,
  SubmittedBookingResult,
  TrackedBookingResult,
} from '../types/booking';

export const customerBookingService = {
  async loadInitialData() {
    const sb = requireSupabase();
    const [settingsRes, servicesRes, hoursRes, holidaysRes, breaksRes] = await Promise.all([
      sb.from('business_settings').select('*').limit(1).maybeSingle(),
      sb
        .from('services')
        .select('id, name, description, duration_minutes, price, image_url')
        .eq('is_active', true)
        .order('price', { ascending: true }),
      sb.from('operating_hours').select('*').order('day_of_week', { ascending: true }),
      sb.from('holidays').select('holiday_date, reason').order('holiday_date', { ascending: true }),
      sb
        .from('break_times')
        .select('title, is_recurring, day_of_week, specific_date, start_time, end_time')
        .eq('is_active', true),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (servicesRes.error) throw new Error(servicesRes.error.message);
    if (hoursRes.error) throw new Error(hoursRes.error.message);
    if (holidaysRes.error) throw new Error(holidaysRes.error.message);
    if (breaksRes.error) throw new Error(breaksRes.error.message);

    const rawBusiness = (settingsRes.data as BusinessProfile | null) ?? null;
    const fallbackWa = String(import.meta.env.VITE_WHATSAPP_NUMBER ?? '').trim();
    const business = rawBusiness
      ? {
          ...rawBusiness,
          whatsapp_number: rawBusiness.whatsapp_number?.trim() || fallbackWa,
        }
      : null;

    return {
      business,
      services: (servicesRes.data ?? []) as ServiceCatalogItem[],
      operatingHours: (hoursRes.data ?? []) as OperatingHour[],
      holidays: (holidaysRes.data ?? []) as Holiday[],
      breakTimes: (breaksRes.data ?? []) as BreakTime[],
    };
  },

  async getBusySlots(bookingDate: string): Promise<BusySlot[]> {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('get_busy_slots', {
      p_booking_date: bookingDate,
    });
    if (error) throw new Error(error.message);
    return (data ?? []) as BusySlot[];
  },

  async submitBooking(input: {
    customer_name: string;
    customer_whatsapp: string;
    customer_address: string;
    customer_notes: string;
    service_id: string;
    booking_date: string;
    start_time: string;
    payment_method: PaymentMethod;
    customer_latitude?: number | null;
    customer_longitude?: number | null;
  }): Promise<SubmittedBookingResult> {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('submit_customer_booking', {
      p_customer_name: input.customer_name,
      p_customer_whatsapp: input.customer_whatsapp,
      p_customer_address: input.customer_address,
      p_customer_notes: input.customer_notes,
      p_service_id: input.service_id,
      p_booking_date: input.booking_date,
      p_start_time: `${input.start_time.slice(0, 5)}:00`,
      p_payment_method: input.payment_method,
      p_customer_latitude: input.customer_latitude ?? null,
      p_customer_longitude: input.customer_longitude ?? null,
    });

    if (error) {
      throw new Error(error.message);
    }

    return data as SubmittedBookingResult;
  },

  async trackBooking(
    bookingCode: string,
    whatsappNumber: string
  ): Promise<TrackedBookingResult | null> {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('track_customer_booking', {
      p_booking_code: bookingCode,
      p_customer_whatsapp: whatsappNumber,
    });

    if (error) throw new Error(error.message);
    return (data as TrackedBookingResult | null) ?? null;
  },

  async loadReviews(): Promise<CustomerReview[]> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('customer_reviews')
      .select('id, booking_code, customer_name, service_name, rating, comment, created_at')
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      // Abaikan jika tabel migrasi ulasan belum dijalankan di Supabase
      const msg = error.message.toLowerCase();
      if (msg.includes('customer_reviews') || msg.includes('schema cache')) {
        return [];
      }
      throw new Error(error.message);
    }

    return (data ?? []) as CustomerReview[];
  },

  async submitReview(input: {
    booking_code: string;
    rating: number;
    comment: string;
  }): Promise<CustomerReview> {
    const sb = requireSupabase();
    const { data, error } = await sb.rpc('submit_booking_review', {
      p_booking_code: input.booking_code,
      p_rating: input.rating,
      p_comment: input.comment,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('submit_booking_review') || msg.includes('schema cache')) {
        throw new Error(
          'Fitur rating belum aktif di server Supabase. Jalankan migrasi SQL customer_reviews_migration.sql terlebih dahulu.'
        );
      }
      throw new Error(error.message);
    }

    return data as CustomerReview;
  },
};

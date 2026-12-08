export type PaymentMethod = 'cash' | 'transfer';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'on_the_way'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface BusinessProfile {
  id: string;
  business_name: string;
  therapist_name: string;
  whatsapp_number: string;
  service_areas: string[];
  address: string;
  description: string;
  booking_buffer_minutes: number;
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  image_url: string | null;
}

export interface OperatingHour {
  day_of_week: number;
  is_open: boolean;
  open_time: string;
  close_time: string;
}

export interface Holiday {
  holiday_date: string;
  reason: string;
}

export interface BreakTime {
  title: string;
  is_recurring: boolean;
  day_of_week: number | null;
  specific_date: string | null;
  start_time: string;
  end_time: string;
}

export interface BusySlot {
  start_time: string;
  end_time: string;
}

export interface SubmittedBookingResult {
  id: string;
  booking_code: string;
  status: BookingStatus;
  booking_date: string;
  start_time: string;
  end_time: string;
  service_name: string;
  service_price: number;
  service_duration_minutes: number;
  payment_method: PaymentMethod;
}

export interface TrackedBookingResult {
  booking_code: string;
  customer_name: string;
  status: BookingStatus;
  booking_date: string;
  start_time: string;
  end_time: string;
  service_name: string;
  service_price: number;
  service_duration_minutes: number;
  rejection_reason: string | null;
  payment_method: PaymentMethod;
  payment_status: 'pending' | 'paid' | 'refunded';
}

export interface CustomerReview {
  id: string;
  booking_code: string;
  customer_name: string;
  service_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'on_the_way'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type PaymentMethod = 'cash' | 'transfer';
export type PaymentStatus = 'pending' | 'paid' | 'refunded';

export interface AdminUser {
  user_id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface BusinessSettings {
  id: string;
  business_name: string;
  therapist_name: string;
  whatsapp_number: string;
  service_areas: string[];
  address: string;
  description: string;
  booking_buffer_minutes: number;
  booking_web_url: string;
  created_at: string;
  updated_at: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface OperatingHour {
  id: string;
  day_of_week: number; // 0 = Minggu ... 6 = Sabtu
  is_open: boolean;
  open_time: string; // HH:mm:ss
  close_time: string; // HH:mm:ss
  updated_at: string;
}

export interface Holiday {
  id: string;
  holiday_date: string; // YYYY-MM-DD
  reason: string;
  created_at: string;
}

export interface BreakTime {
  id: string;
  title: string;
  is_recurring: boolean;
  day_of_week: number | null;
  specific_date: string | null;
  start_time: string; // HH:mm:ss
  end_time: string; // HH:mm:ss
  is_active: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  booking_code: string;
  customer_name: string;
  customer_whatsapp: string;
  customer_address: string;
  customer_notes: string;
  customer_latitude: number | null;
  customer_longitude: number | null;
  service_id: string | null;
  service_name: string;
  service_price: number;
  service_duration_minutes: number;
  booking_date: string; // YYYY-MM-DD
  start_time: string; // HH:mm:ss
  end_time: string; // HH:mm:ss
  status: BookingStatus;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  transaction?: Transaction | null;
}

export interface Transaction {
  id: string;
  booking_id: string | null;
  amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  paid_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
  booking?: Pick<
    Booking,
    'id' | 'booking_code' | 'customer_name' | 'service_name' | 'booking_date' | 'start_time' | 'status'
  > | null;
}

export interface ConflictCheckResult {
  conflict: boolean;
  reason: string | null;
}

export type AppTab =
  | 'dashboard'
  | 'bookings'
  | 'schedule'
  | 'transactions'
  | 'services'
  | 'settings';

export interface CustomerReview {
  id: string;
  booking_id: string;
  booking_code: string;
  customer_name: string;
  service_name: string;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

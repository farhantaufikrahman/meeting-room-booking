// Bentuk data mengikuti response JSON backend Go (backend/controller/*).

export type Role = "user" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface Room {
  id: number;
  name: string;
  location: string;
  capacity: number;
}

export type BookingStatus = "confirmed" | "checked_in" | "cancelled" | "released";

export interface Booking {
  id: number;
  room_id: number;
  room_name: string;
  booked_by: string;
  series_id: string | null;
  title: string;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  checked_in_at: string | null;
}

export type NotificationType =
  | "booking_created"
  | "booking_updated"
  | "booking_cancelled"
  | "booking_reminder"
  | "series_created"
  | "series_cancelled"
  | "booking_released"
  | "booking_ended";

export interface AppNotification {
  id: number;
  booking_id: number;
  type: NotificationType | string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface RecurringResult {
  series_id: string;
  bookings: Booking[];
}

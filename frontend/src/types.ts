export type UserRole = 'farmer' | 'buyer' | 'delivery_agent' | 'transporter' | 'admin';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone_number?: string;
  role: UserRole;
  location?: string;
  region?: string;
  national_id?: string;
  is_verified?: boolean;
  is_active: boolean;
  created_at?: string;
}

export interface FarmerPaymentAccount {
  id: number;
  farmer_id: number;
  provider: string;
  subaccount_code: string;
  business_name: string;
  settlement_bank: string;
  account_number: string;
  currency: string;
  verification_status: string;
  is_active: boolean;
}

export interface Farmer {
  id: number;
  user_id: number;
  farm_name: string;
  phone?: string;
  location: string;
  business_description?: string;
  profile_image?: string;
  is_live_suspended?: boolean;
  payment_account?: FarmerPaymentAccount;
}

export interface Product {
  id: number;
  farmer_id: number;
  name: string;
  category: string;
  description: string;
  price_pesewas: number;
  price_ghs: number;
  unit: string;
  quantity: number;
  location: string;
  images?: string;
  availability_status: string;
  approval_status?: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  farmer_name?: string;
  farmer_phone?: string;
  average_rating?: number;
  review_count?: number;
}

export interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  category: string;
  unit: string;
  unit_price_pesewas: number;
  unit_price_ghs: number;
  quantity: number;
  subtotal_pesewas: number;
  subtotal_ghs: number;
  image?: string;
  farmer_name?: string;
  available_stock: number;
}

export interface OrderItem {
  id: number;
  product_id: number;
  farmer_id: number;
  quantity: number;
  unit_price_pesewas: number;
  subtotal_pesewas: number;
  unit_price_ghs: number;
  subtotal_ghs: number;
  product_name?: string;
}

export interface Order {
  id: number;
  order_number: string;
  buyer_id: number;
  total_amount_pesewas: number;
  total_amount_ghs: number;
  payment_status: 'PENDING' | 'SUCCESSFUL' | 'FAILED' | 'CANCELLED' | 'ABANDONED';
  order_status: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'READY_FOR_DELIVERY' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED' | 'FAILED';
  delivery_address: string;
  delivery_city: string;
  contact_phone: string;
  notes?: string;
  created_at: string;
  updated_at?: string;
  items: OrderItem[];
}

export interface PaymentSplit {
  farmer_id: number;
  subaccount_code: string;
  farmer_share_pesewas: number;
  farmer_share_ghs: number;
  platform_fee_pesewas: number;
  platform_fee_ghs: number;
  settlement_status: string;
}

export interface LocationEvent {
  id: number;
  delivery_id: number;
  latitude: number;
  longitude: number;
  location_name?: string;
  status: string;
  timestamp: string;
}

export interface DeliveryFarmerContact {
  farmer_id: number;
  farm_name: string;
  farmer_name?: string;
  phone?: string;
  email?: string;
  location?: string;
}

export interface Delivery {
  id: number;
  order_id: number;
  order_number?: string;
  delivery_agent_id?: number;
  delivery_agent_name?: string;
  delivery_agent_phone?: string;
  transporter_id?: number;
  transporter_name?: string;
  transporter_phone?: string;
  status: 'ASSIGNED' | 'ACCEPTED' | 'DECLINED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED';
  pickup_location: string;
  delivery_location: string;
  current_lat?: number;
  current_lng?: number;
  notes?: string;
  assigned_at?: string;
  delivered_at?: string;
  updated_at?: string;
  buyer_name?: string;
  buyer_phone?: string;
  buyer_email?: string;
  farmer_name?: string;
  farmer_phone?: string;
  farmer_location?: string;
  farmer_contacts?: DeliveryFarmerContact[];
  my_response?: 'ACCEPTED' | 'DECLINED' | null;
  declined_count?: number;
  location_events: LocationEvent[];
  order?: Order;
}

export interface Review {
  id: number;
  product_id: number;
  buyer_id: number;
  order_id: number;
  rating: number;
  comment: string;
  created_at: string;
  buyer_name?: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  text: string;
  is_read: boolean;
  created_at: string;
  sender_name?: string;
}

export interface Conversation {
  id: number;
  buyer_id: number;
  farmer_id: number;
  buyer_name?: string;
  farmer_name?: string;
  created_at: string;
  updated_at?: string;
  last_message?: Message;
}

export interface AuditLog {
  id: number;
  user_id?: number;
  user_email?: string;
  action: string;
  resource?: string;
  ip_address?: string;
  details?: string;
  status: string;
  timestamp: string;
}

export interface LiveStream {
  id: number;
  farmer_id: number;
  farmer_user_id: number;
  farm_name: string;
  farmer_location: string;
  farmer_is_suspended?: boolean;
  title: string;
  description?: string;
  channel_name: string;
  provider: string;
  status: 'CREATED' | 'LIVE' | 'ENDED' | 'TERMINATED';
  thumbnail_url?: string;
  scheduled_start_at?: string;
  started_at?: string;
  ended_at?: string;
  replay_url?: string;
  viewer_count: number;
  comment_count: number;
  created_at?: string;
  attached_products: Product[];
}

export interface LiveTokenPayload {
  stream_id: number;
  channel_name: string;
  provider: string;
  role: 'host' | 'audience';
  uid: number;
  token: string;
  expires_at: string;
  can_publish: boolean;
  agora_app_id?: string | null;
}

export interface LiveComment {
  id: number;
  stream_id: number;
  user_id: number;
  sender_name: string;
  sender_role: string;
  text: string;
  moderation_status: string;
  created_at: string;
}

export interface LiveReport {
  id: number;
  stream_id: number;
  stream_title?: string;
  farmer_id?: number;
  farm_name?: string;
  comment_id?: number;
  comment_text?: string;
  reporter_id: number;
  reporter_name?: string;
  reason: string;
  status: 'OPEN' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';
  moderator_id?: number;
  resolution_notes?: string;
  resolved_at?: string;
  created_at?: string;
}

export interface IntegrationStatus {
  paystack_configured: boolean;
  paystack_mode: string;
  paystack_public_key: string;
  paystack_secret_key_masked: string;
  platform_commission_percent: number;
  paystack_business_name: string;
  paystack_settlement_bank: string;
  paystack_account_number_masked: string;
  email_configured: boolean;
  email_enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_password_configured: boolean;
  imap_host: string;
  imap_port: number;
  emails_from_email: string;
  emails_from_name: string;
}

export interface EmailMessageItem {
  id: number;
  sender_user_id?: number;
  recipient_user_id?: number;
  sender_email: string;
  recipient_email: string;
  sender_name?: string;
  recipient_name?: string;
  subject: string;
  body_text: string;
  direction: 'OUTBOUND' | 'INBOUND';
  category: string;
  status: string;
  is_read: boolean;
  error_detail?: string;
  created_at?: string;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  link?: string;
  is_read: boolean;
  created_at?: string;
}

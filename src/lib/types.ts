/* The admin's records. Field names follow the public site and the planned backend. */

export type Category = "Campervan" | "Motorhome";
export type VehicleStatus = "available" | "on_hire" | "in_prep" | "off_road";

export type Vehicle = {
  slug: string;
  name: string;
  registration: string;
  category: Category;
  status: VehicleStatus;
  berths: number;
  seats: number;
  transmission: "Manual" | "Automatic";
  fuel: string;
  mileage: number;
  nextService: string; // ISO day
  pricePerNight: number;
  deposit: number;
  summary: string;
  description: string; // paragraphs separated by a blank line
  photo: string; // URL of the first photo on the website
  amenities: string[];
  blockedDates: string[]; // ISO days closed for servicing, repairs or owner use
};

export type Customer = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  town: string;
  postcode: string;
  createdAt: string;
  notes: string;
};

/** Website requests arrive as pending; the admin confirms or cancels them. */
export type RequestStatus = "pending" | "confirmed" | "cancelled";

export type AgreementStatus = "none" | "draft" | "sent" | "signed";
export type DepositStatus = "not_taken" | "held" | "refunded";

export type Condition = "ok" | "minor" | "major";
export type ItemCheck = "ok" | "attention";

export type DamageSheet = {
  kind: "collection" | "return";
  mileage: string;
  fuel: "full" | "three_quarters" | "half" | "quarter" | "";
  cleanliness: "good" | "fair" | "needs_cleaning" | "";
  date: string;
  exterior: Record<string, { condition: Condition; note: string }>;
  interior: Record<string, { check: ItemCheck; note: string }>;
  photos: { name: string; size: number }[];
  customerName: string;
  checkedBy: string;
  confirmed: boolean;
  savedAt: string;
};

export type Booking = {
  reference: string;
  customerId: string;
  vanSlug: string;
  from: string;
  to: string;
  people: number;
  extraDriver: boolean;
  pet: boolean;
  status: RequestStatus;
  source: "website" | "phone";
  createdAt: string;
  /** Price per night when booked, so later price changes don't rewrite old hires. */
  pricePerNight: number;
  deposit: number;
  depositStatus: DepositStatus;
  licenceCheck: { checkedAt: string; endorsements: number } | null;
  agreement: { status: AgreementStatus; generatedAt: string; sentAt: string; signedAt: string };
  damage: Partial<Record<"collection" | "return", DamageSheet>>;
  notes: string;
};

/** "Stripe" is a card payment the customer made online through the website; the backend records it from Stripe's webhook. */
export type PaymentMethod = "Stripe" | "Card" | "Bank transfer" | "Cash";
export type PaymentStatus = "received" | "pending";
export type PaymentKind = "Hire charge" | "Part payment" | "Balance" | "Deposit refund";

export type Payment = {
  id: string;
  reference: string;
  date: string;
  kind: PaymentKind;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
};

export type DocumentKind = "photo_id" | "proof_of_address" | "licence";
export type DocumentStatus = "to_review" | "verified" | "rejected";

export type CustomerDocument = {
  id: string;
  customerId: string;
  reference: string;
  kind: DocumentKind;
  fileName: string;
  size: number;
  uploadedAt: string;
  status: DocumentStatus;
  reviewedAt: string;
};

/** A request for documents sent to a customer, so the admin can see who has been chased. */
export type DocumentRequest = { customerId: string; kind: DocumentKind; requestedAt: string };

export type Enquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: string;
  status: "new" | "handled";
};

export type DB = {
  vehicles: Vehicle[];
  customers: Customer[];
  bookings: Booking[];
  payments: Payment[];
  documents: CustomerDocument[];
  documentRequests: DocumentRequest[];
  enquiries: Enquiry[];
  /** Ids of notifications the admin has read. Missing in data saved before the bell existed. */
  readNotices?: string[];
};

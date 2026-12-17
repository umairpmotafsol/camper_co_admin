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
  /** The standard nightly price, used on any date without its own price. */
  pricePerNight: number;
  /** Nightly prices for particular dates (ISO day → £), for seasons, weekends and events. */
  prices?: Record<string, number>;
  deposit: number;
  summary: string;
  description: string; // paragraphs separated by a blank line
  photo: string; // URL of the first photo on the website
  amenities: string[];
  blockedDates: string[]; // ISO days closed for servicing, repairs or owner use
  /** Cleaning after a hire. Doesn't affect availability. Missing until the van first comes back. */
  prep?: PrepState;
};

/** "dirty" from when the in sheet is saved until every prep job is ticked; then "ready". */
export type PrepState = {
  status: "dirty" | "ready";
  /** The hire it came back from. */
  reference?: string;
  since: string;
  done: string[];
  readyAt?: string;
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

/** Every booking is confirmed when it is made, on the website or by the admin. Only a cancellation changes it. */
export type BookingStatus = "confirmed" | "cancelled";

export type AgreementStatus = "none" | "draft" | "sent" | "signed";

/** A signature given on screen. The drawn signature is kept as a PNG data URL. */
export type AgreementSignature = {
  hirerName: string;
  image: string;
  staffName: string;
  /** Full timestamp of the signing. */
  signedAt: string;
};

/** The charges as they stood when the hirer signed, so the signed copy never changes afterwards. */
export type AgreementSnapshot = { nights: number; pricePerNight: number; rate?: string; hire: number; extras: number; total: number; paid: number; balance: number; deposit: number; address: string };

export type Agreement = {
  status: AgreementStatus;
  generatedAt: string;
  sentAt: string;
  signedAt: string;
  /** Present when signed on screen. Older agreements were signed on paper. */
  signature?: AgreementSignature;
  snapshot?: AgreementSnapshot;
};

/** Extra nights offered to a customer. The dates are held while they sign the updated agreement and
    pay through the link they're emailed; then the booking's return date and total change. */
export type Extension = {
  id: string;
  /** The return date before the extension, and the new one. */
  from: string;
  to: string;
  nightly: number[];
  extra: number;
  /** What the customer pays through the link: the extra nights plus anything already owing. */
  due: number;
  status: "sent" | "confirmed" | "cancelled";
  sentTo: string;
  createdAt: string;
  confirmedAt?: string;
};

/** A customer's signature drawn on the signing pad, kept as a PNG data URL. */
export type PadSignature = { name: string; image: string; signedAt: string };

/** Signed paperwork emailed to the customer. The hire agreement and the collection damage sheet
    go together in one email; the return damage sheet goes on its own. The backend sends them. */
export type PaperworkEmail = {
  kind: "collection" | "return" | "charges" | "extension_offer" | "extension" | "cancellation";
  to: string;
  documents: string[];
  status: "waiting" | "sent";
  queuedAt: string;
  sentAt?: string;
};
/** "settled": after the return check the deposit went towards damage charges, with any rest refunded. */
export type DepositStatus = "not_taken" | "held" | "refunded" | "settled";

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
  /** The customer's signature on the pad. Sheets from before the pad were signed on paper. */
  signature?: PadSignature;
  /** One photo per fixed angle, the same on the out and in sheets so each pair can be compared. */
  shots?: Record<string, PhotoShot>;
};

/** A photo for one angle, shrunk in the browser. The backend will keep the full-size original. */
export type PhotoShot = { image: string; name: string; takenAt: string };

/** Something that looks new on the in sheet, found by the AI photo check. Staff decide on each one. */
export type Finding = {
  id: string;
  area: string;
  angle?: string;
  title: string;
  severity: "minor" | "major";
  /** 0–1: how sure the check is. */
  confidence: number;
  suggested: number;
  state: "new" | "added" | "dismissed";
};

export type SettleOutcome = "full" | "deduct" | "none";

export type Charge = { id: string; label: string; amount: number; source: "sheet" | "ai" | "manual" };

/** Comparing the out and in sheets after a hire, and what the customer is charged. */
export type Assessment = {
  status: "draft" | "final";
  findings: Finding[];
  /** When the AI photo check last ran. */
  checkedAt?: string;
  charges: Charge[];
  notes: string;
  finalisedAt?: string;
  /** How the deposit was settled: in full, minus the charges, or not refunded at all. */
  outcome?: SettleOutcome;
  /** Worked out when finalised: kept from the deposit, refunded, and still to pay. */
  kept?: number;
  refunded?: number;
  due?: number;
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
  status: BookingStatus;
  source: "website" | "phone";
  createdAt: string;
  /** Price per night when booked, so later price changes don't rewrite old hires. */
  pricePerNight: number;
  /** The price of each night when booked, when they differ by date. Older bookings have one flat price. */
  nightly?: number[];
  deposit: number;
  depositStatus: DepositStatus;
  licenceCheck: { checkedAt: string; endorsements: number } | null;
  agreement: Agreement;
  damage: Partial<Record<"collection" | "return", DamageSheet>>;
  notes: string;
  /** Signed paperwork for the customer's inbox. */
  emails?: PaperworkEmail[];
  /** The damage report after the return: out sheet against in sheet, and any charges. */
  assessment?: Assessment;
  /** Set when the booking is cancelled. */
  cancellation?: Cancellation;
  /** Extra nights asked for during or before the hire. */
  extensions?: Extension[];
  /** Agreements replaced by a newer one, for example after an extension. */
  agreementHistory?: Agreement[];
};

/** "Stripe" is a card payment the customer made online through the website; the backend records it from Stripe's webhook. */
/** "Deposit": kept from the security deposit to cover damage charges. */
export type PaymentMethod = "Stripe" | "Card" | "Bank transfer" | "Cash" | "Deposit" | "Account credit";
export type PaymentStatus = "received" | "pending";
export type PaymentKind = "Hire charge" | "Part payment" | "Balance" | "Deposit refund" | "Damage charge" | "Extension";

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
  /** Every change to customers' account credit. Missing in data saved before credit existed. */
  credits?: CreditEntry[];
};

/** One change to a customer's account credit: added (positive) or used (negative). A customer's
    credit is the sum of their entries, so every pound can be traced. */
export type CreditEntry = {
  id: string;
  customerId: string;
  amount: number;
  reason: string;
  /** The booking it came from or went to. */
  reference?: string;
  at: string;
};

/** How a booking was cancelled. */
export type Cancellation = { at: string; outcome: "no_refund" | "credit"; credit: number; note: string };

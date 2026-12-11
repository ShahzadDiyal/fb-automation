export type CtaType = "none" | "message" | "whatsapp" | "call";

export interface SavedLocation {
  id: string;
  name: string;
  placeId: string;
}

export interface CaptionTemplate {
  id: string;
  name: string;
  body: string;
}

export interface Settings {
  appId: string;
  appSecretEnc: string; // AES-256-GCM encrypted, never sent to client
  graphVersion: string;
  defaultGapSeconds: number;
  timezone: string;
  locations: SavedLocation[];
  templates: CaptionTemplate[];
  defaultCommentText?: string; // back-compat single text ("---" line = alag comment)
  defaultCommentTexts?: string[]; // multiple default comments, tartib se lagte hain
}

export type AccountStatus = "connected" | "needs_reconnect" | "error";

export interface FbAccount {
  id: string; // internal id
  fbUserId: string;
  name: string;
  userTokenEnc: string;
  tokenExpiresAt: string | null; // ISO; long-lived user token ~60 days
  status: AccountStatus;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

export interface PageDefaults {
  locationName: string;
  placeId: string;
  whatsapp: string;
  captionTemplate: string;
}

export interface FbPage {
  id: string; // Facebook Page ID
  accountId: string; // internal account id
  name: string;
  category: string | null;
  pictureUrl: string | null;
  pageTokenEnc: string;
  enabled: boolean;
  defaults: PageDefaults;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  filename: string; // stored name under uploads/
  originalName: string;
  mime: string;
  size: number;
  hash: string; // sha256 of file bytes, for duplicate detection
  tag: string; // e.g. sofas / wardrobes
  createdAt: string;
}

export type BatchStatus =
  | "ready" // queue created, posting NOT started until user clicks Run queue
  | "queued"
  | "running"
  | "paused"
  | "completed"
  | "partial"
  | "cancelled";

export interface Batch {
  id: string;
  createdAt: string;
  status: BatchStatus;
  gapSeconds: number;
  cta: CtaType;
  autoComment?: boolean; // first comment with m.me/WhatsApp links (default ON)
  commentText?: string; // back-compat single text ("---" line = alag comment)
  commentTexts?: string[]; // user ke comments (1+), sab posts par yehi tartib se
  scheduledFor: string | null;
  total: number;
  /** Idempotency key from the client: same key = same batch, never a duplicate queue. */
  clientRequestId?: string;
  /** Location error par auto-pause ki tafseel; Continue dabane tak batch paused. */
  locationPause?: {
    locationName: string;
    locationKey: string;
    warning: string;
    jobId: string;
    pausedAt: string;
  } | null;
  /** Jin locations par user Continue kar chuka hai; is batch mein dobara pause nahi. */
  acknowledgedLocations?: string[];
}

export type JobStatus =
  | "pending"
  | "running"
  | "done"
  | "failed"
  | "cancelled";

export interface PostVerification {
  locationAttached: string | null; // place name Facebook reports on the post
  ctaAttached: string | null; // call_to_action type Facebook reports
  checkedAt: string;
  error: string | null; // readback failure; never fails the post itself
  // Auto first comment (m.me + WhatsApp links): the per-post message entry
  // that actually works via API, since the MESSAGE_PAGE button is rejected.
  commentRequested?: boolean;
  commentId?: string | null; // pehle kamyab comment ki Facebook ID (back-compat)
  commentError?: string | null; // pehli comment failure; post stays done
  commentIds?: (string | null)[]; // har comment ki ID, tartib se (null = fail)
  commentErrors?: (string | null)[]; // har comment ki failure wajah (null = lag gaya)
  commentsPosted?: number; // kitne comments lag gaye, maslan 2
  commentsTotal?: number; // kul kitne comments thay, maslan 3
}

export interface Job {
  id: string;
  batchId: string;
  accountId: string;
  pageId: string;
  pageName: string;
  caption: string;
  imageIds: string[];
  locationName: string;
  placeId: string;
  cta: CtaType;
  whatsapp: string;
  autoComment?: boolean; // undefined = ON (jobs created before this feature)
  commentText?: string; // back-compat single text ("---" line = alag comment)
  commentTexts?: string[]; // 1+ comments tartib se; khaali = default message
  runAfter: string; // ISO; queue will not run before this (schedule + gap spacing)
  status: JobStatus;
  attempts: number;
  fbPostId: string | null;
  fbPostUrl: string | null;
  error: string | null;
  warning: string | null;
  verification?: PostVerification | null;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
  claimedAt?: string | null; // running claim ka time; 5 min purana = stuck
  claimId?: string | null; // sirf yehi worker result likh sakta hai
  retryArmed?: boolean; // sirf ye post retry chalegi, batch disturb nahi hogi
}

export interface LogEntry {
  id: string;
  ts: string;
  level: "info" | "warn" | "error";
  message: string;
  batchId?: string;
  jobId?: string;
}

export type MarketplaceStatus = "pending" | "done" | "skipped";

export interface MarketplaceListing {
  id: string;
  title: string;
  price: number; // GBP
  description: string;
  location: string;
  condition: string;
  category: string;
  availability: string; // "In stock" / "Single item"
  delivery: string; // "Pickup" / "Shipping" / "Delivery"
  tags: string[];
  imageIds: string[];
  status: MarketplaceStatus;
  accountId?: string; // kis connected ID se lagani hai
  accountName?: string;
  createdAt: string;
  doneAt: string | null;
}

export interface Store {
  settings: Settings;
  accounts: FbAccount[];
  pages: FbPage[];
  media: MediaItem[];
  batches: Batch[];
  jobs: Job[];
  logs: LogEntry[];
  marketplace: MarketplaceListing[];
}

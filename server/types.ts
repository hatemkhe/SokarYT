export interface LeakItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  scheduledTime: string | null; // YYYY-MM-DD or null ("Unspecified")
  eventType: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeakSummary {
  id: string;
  name: string;
  excerpt: string | null;
  hasFullDescription: boolean;
  imageUrl: string | null;
  scheduledTime: string | null;
  eventType: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeakIndex {
  version: number;
  items: LeakSummary[];
}

export interface StoredImage {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  dataBase64: string;
}

export interface AdminRecord {
  username: string;
  passwordHash: string; // format: scrypt:<saltHex>:<hashHex>
  claimedAt: string;
}

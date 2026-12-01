export type Language = 'en' | 'ar';
export type Theme = 'dark' | 'light';

export interface LeakItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  scheduledTime: string | null;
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

export interface LeakFormPayload {
  name: string;
  description: string | null;
  imageUrl: string | null;
  scheduledTime: string | null;
  eventType: string | null;
}

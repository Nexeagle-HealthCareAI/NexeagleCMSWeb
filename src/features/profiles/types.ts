// Marketing → Business profile (CMS API: ProfilesController, /api/v1/profiles).

export type Brand = 'nexeagle' | 'doctordekho';
export type Channel = 'whatsapp' | 'google' | 'facebook' | 'instagram';
export type Day = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

/** One open spell; "HH:mm", 24-hour. A day with no spell is closed. */
export interface DayHours { day: Day; open: string; close: string }

export interface BrandFacts {
  name: string;
  about?: string | null;
  description?: string | null;
  category?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  addressLine?: string | null;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  landmark?: string | null;
  mapsUrl?: string | null;
  hours: DayHours[];
  bookingUrl?: string | null;
  /** Google's "write a review" link; fills itself from the linked Business Profile. Doctor Dekho asks patients to use it after a visit. */
  reviewUrl?: string | null;
}

export interface ProfileCheck { field: string; label: string; why: string }
export interface ProfileTexts { hoursReply?: string | null; addressReply?: string | null; bookingReply?: string | null; instagramBio?: string | null }

export interface BrandProfile extends BrandFacts {
  brand: Brand;
  updatedBy?: string | null;
  updatedAt: string;
  checks: ProfileCheck[];
  texts: ProfileTexts;
}

export interface ProfileChannel {
  channel: Channel;
  ref: string;
  label: string;
  brand?: Brand | null;
  problem?: string | null;
  editable: boolean;
  canApply: boolean;
  lastAppliedAt?: string | null;
  lastAppliedBy?: string | null;
  lastError?: string | null;
}

export interface ProfilesOverview { profiles: BrandProfile[]; channels: ProfileChannel[]; canEdit: boolean }

export interface FieldChange { label: string; now?: string | null; then?: string | null; changes: boolean }

export interface ProfilePreview {
  channel: Channel;
  ref: string;
  brand?: Brand | null;
  label: string;
  changes: FieldChange[];
  byHand: FieldChange[];
  byHandNote?: string | null;
  problem?: string | null;
  openUrl?: string | null;
}

export interface GbpLocation { name: string; accountName?: string | null; title: string; address?: string | null }

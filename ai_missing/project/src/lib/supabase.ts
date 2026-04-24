import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'ngo';
  organization?: string;
  created_at: string;
}

export interface MissingPerson {
  id: string;
  name: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  height?: number;
  description?: string;
  last_seen_location: string;
  last_seen_date: string;
  image_urls: string[];
  face_embeddings: any[];
  status: 'active' | 'found' | 'expired';
  expiry_date: string;
  reported_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Alert {
  id: string;
  missing_person_id: string;
  video_id?: string;
  confidence_score: number;
  matched_at: string;
  frame_url?: string;
  location?: string;
  status: 'new' | 'reviewed' | 'false_positive';
  reviewed_by?: string;
  created_at: string;
  missing_person?: MissingPerson;
}

export interface Video {
  id: string;
  video_url: string;
  source: 'upload' | 'cctv';
  location?: string;
  uploaded_by?: string;
  processed: boolean;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  frames_extracted: number;
  matches_found: number;
  uploaded_at: string;
  processed_at?: string;
}

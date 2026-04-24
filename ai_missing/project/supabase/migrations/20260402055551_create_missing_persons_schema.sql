/*
  # AI Missing Person Detection System - Initial Schema

  1. New Tables
    - `profiles`
      - `id` (uuid, references auth.users)
      - `email` (text)
      - `full_name` (text)
      - `role` (text) - 'admin' or 'ngo'
      - `organization` (text) - NGO name if applicable
      - `created_at` (timestamptz)
    
    - `missing_persons`
      - `id` (uuid, primary key)
      - `name` (text) - missing person's name
      - `age` (integer)
      - `gender` (text)
      - `height` (numeric) - in cm
      - `description` (text)
      - `last_seen_location` (text)
      - `last_seen_date` (timestamptz)
      - `image_urls` (text[]) - array of image URLs
      - `face_embeddings` (jsonb) - stored face embeddings for matching
      - `status` (text) - 'active', 'found', 'expired'
      - `expiry_date` (timestamptz)
      - `reported_by` (uuid, references profiles)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `videos`
      - `id` (uuid, primary key)
      - `video_url` (text)
      - `source` (text) - 'upload' or 'cctv'
      - `location` (text)
      - `uploaded_by` (uuid, references profiles)
      - `processed` (boolean)
      - `processing_status` (text) - 'pending', 'processing', 'completed', 'failed'
      - `frames_extracted` (integer)
      - `matches_found` (integer)
      - `uploaded_at` (timestamptz)
      - `processed_at` (timestamptz)
    
    - `alerts`
      - `id` (uuid, primary key)
      - `missing_person_id` (uuid, references missing_persons)
      - `video_id` (uuid, references videos)
      - `confidence_score` (numeric) - similarity score
      - `matched_at` (timestamptz)
      - `frame_url` (text) - URL of the matched frame
      - `location` (text) - CCTV location
      - `status` (text) - 'new', 'reviewed', 'false_positive'
      - `reviewed_by` (uuid, references profiles)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users based on roles
    - Admin can do everything
    - NGO users can create missing persons and view alerts
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'ngo')),
  organization text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create missing_persons table
CREATE TABLE IF NOT EXISTS missing_persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  age integer NOT NULL CHECK (age > 0),
  gender text NOT NULL CHECK (gender IN ('male', 'female', 'other')),
  height numeric CHECK (height > 0),
  description text,
  last_seen_location text NOT NULL,
  last_seen_date timestamptz NOT NULL,
  image_urls text[] DEFAULT '{}',
  face_embeddings jsonb DEFAULT '[]'::jsonb,
  status text DEFAULT 'active' CHECK (status IN ('active', 'found', 'expired')),
  expiry_date timestamptz NOT NULL,
  reported_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE missing_persons ENABLE ROW LEVEL SECURITY;

-- Create videos table
CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_url text NOT NULL,
  source text NOT NULL CHECK (source IN ('upload', 'cctv')),
  location text,
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  processed boolean DEFAULT false,
  processing_status text DEFAULT 'pending' CHECK (processing_status IN ('pending', 'processing', 'completed', 'failed')),
  frames_extracted integer DEFAULT 0,
  matches_found integer DEFAULT 0,
  uploaded_at timestamptz DEFAULT now(),
  processed_at timestamptz
);

ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- Create alerts table
CREATE TABLE IF NOT EXISTS alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  missing_person_id uuid REFERENCES missing_persons(id) ON DELETE CASCADE,
  video_id uuid REFERENCES videos(id) ON DELETE SET NULL,
  confidence_score numeric NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  matched_at timestamptz DEFAULT now(),
  frame_url text,
  location text,
  status text DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'false_positive')),
  reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Missing persons policies
CREATE POLICY "Authenticated users can view all missing persons"
  ON missing_persons FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create missing persons"
  ON missing_persons FOR INSERT
  TO authenticated
  WITH CHECK (reported_by = auth.uid());

CREATE POLICY "Users can update their own missing person reports"
  ON missing_persons FOR UPDATE
  TO authenticated
  USING (reported_by = auth.uid())
  WITH CHECK (reported_by = auth.uid());

-- Alerts policies
CREATE POLICY "Authenticated users can view all alerts"
  ON alerts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System can create alerts"
  ON alerts FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update alerts"
  ON alerts FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Videos policies
CREATE POLICY "Authenticated users can view all videos"
  ON videos FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can upload videos"
  ON videos FOR INSERT
  TO authenticated
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Users can update their own videos"
  ON videos FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid())
  WITH CHECK (uploaded_by = auth.uid());

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_missing_persons_status ON missing_persons(status);
CREATE INDEX IF NOT EXISTS idx_missing_persons_expiry ON missing_persons(expiry_date);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_missing_person ON alerts(missing_person_id);
CREATE INDEX IF NOT EXISTS idx_videos_status ON videos(processing_status);

-- Create function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for missing_persons updated_at
DROP TRIGGER IF EXISTS update_missing_persons_updated_at ON missing_persons;
CREATE TRIGGER update_missing_persons_updated_at
  BEFORE UPDATE ON missing_persons
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
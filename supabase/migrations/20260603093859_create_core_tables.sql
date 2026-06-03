/*
  # Create Core Tables for LectureAI

  ## Summary
  Creates the foundational database schema for the LectureAI platform.

  ## New Tables

  ### profiles
  - Extends Supabase auth.users
  - Tracks admin status, blocked status, and guest accounts
  - `id` - references auth.users
  - `email` - user email address
  - `is_admin` - whether user has admin privileges
  - `is_blocked` - whether user is blocked from accessing the platform
  - `is_guest` - whether account was auto-generated as a guest account
  - `created_at` - timestamp

  ### lectures
  - Stores uploaded lecture content
  - `id` - uuid primary key
  - `user_id` - references profiles
  - `title` - lecture title
  - `content` - raw lecture text
  - `expected_duration_minutes` - user-entered expected time to finish
  - `created_at` - timestamp

  ### processed_lectures
  - Stores AI-processed results for lectures
  - `id` - uuid primary key
  - `lecture_id` - references lectures
  - `user_id` - references profiles
  - `summary` - AI-generated summary
  - `explanation_en` - English explanation with exact text from lecture
  - `explanation_ar` - Arabic translation of the explanation
  - `questions` - JSONB array of quiz questions
  - `status` - processing status (pending, processing, done, error)
  - `error_message` - error details if processing failed
  - `created_at` - timestamp

  ### library_items
  - Saves lectures to user's library
  - `id` - uuid primary key
  - `user_id` - references profiles
  - `lecture_id` - references lectures
  - `title` - saved title for the item
  - `created_at` - timestamp

  ## Security
  - RLS enabled on all tables
  - Users can only access their own data
  - Admins can view all profiles via separate policy
*/

-- Profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  is_admin boolean DEFAULT false NOT NULL,
  is_blocked boolean DEFAULT false NOT NULL,
  is_guest boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

-- Function to auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO profiles (id, email, is_guest)
  VALUES (
    new.id,
    new.email,
    COALESCE((new.raw_user_meta_data->>'is_guest')::boolean, false)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Lectures table
CREATE TABLE IF NOT EXISTS lectures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  expected_duration_minutes integer,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE lectures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own lectures"
  ON lectures FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own lectures"
  ON lectures FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own lectures"
  ON lectures FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own lectures"
  ON lectures FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Processed lectures table
CREATE TABLE IF NOT EXISTS processed_lectures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lecture_id uuid NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  summary text DEFAULT '' NOT NULL,
  explanation_en text DEFAULT '' NOT NULL,
  explanation_ar text DEFAULT '' NOT NULL,
  questions jsonb DEFAULT '[]'::jsonb NOT NULL,
  status text DEFAULT 'pending' NOT NULL,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE processed_lectures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own processed lectures"
  ON processed_lectures FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own processed lectures"
  ON processed_lectures FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own processed lectures"
  ON processed_lectures FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Library items table
CREATE TABLE IF NOT EXISTS library_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lecture_id uuid NOT NULL REFERENCES lectures(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(user_id, lecture_id)
);

ALTER TABLE library_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own library items"
  ON library_items FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own library items"
  ON library_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own library items"
  ON library_items FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

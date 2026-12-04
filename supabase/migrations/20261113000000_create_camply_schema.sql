-- CAMPLY PostgreSQL Schema
-- Single migration for all tables, constraints, functions, triggers, and RLS.
-- Demo data lives in supabase/seed.sql.

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('STUDENT', 'ALUMNI', 'LECTURER', 'ADMIN');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.event_category AS ENUM (
    'Academic', 'Workshop', 'Seminar', 'Webinar',
    'Networking', 'Career Fair', 'Campus Gathering', 'Competition'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.job_type AS ENUM (
    'Internship', 'Full-time', 'Part-time', 'Freelance', 'Remote'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.profile_verification_status AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.universities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  short_name VARCHAR(50),
  logo_url TEXT,
  city VARCHAR(100),
  website VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.faculties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  university_id UUID REFERENCES public.universities(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_id UUID REFERENCES public.faculties(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  role public.user_role NOT NULL DEFAULT 'STUDENT',
  avatar_url TEXT,
  bio TEXT,
  headline TEXT,
  university VARCHAR(255) DEFAULT 'Universitas Indonesia',
  faculty VARCHAR(255),
  major VARCHAR(255),
  student_id VARCHAR(50),
  enrollment_year INT,
  expected_graduation_year INT,
  graduation_year INT,
  current_company VARCHAR(255),
  current_position VARCHAR(255),
  department VARCHAR(255),
  lecturer_id VARCHAR(50),
  is_mentor_available BOOLEAN DEFAULT FALSE,
  mentor_expertise TEXT[] DEFAULT '{}',
  skills TEXT[] DEFAULT '{}',
  linkedin_url TEXT,
  github_url TEXT,
  portfolio_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  connected_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, connected_user_id)
);

CREATE TABLE IF NOT EXISTS public.connection_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  logo_url TEXT,
  industry VARCHAR(100),
  location VARCHAR(100),
  website VARCHAR(255),
  description TEXT,
  verified BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organizer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  banner_url TEXT,
  category public.event_category NOT NULL DEFAULT 'Workshop',
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  location VARCHAR(255) NOT NULL,
  is_online BOOLEAN DEFAULT FALSE,
  online_link TEXT,
  registration_deadline TIMESTAMPTZ,
  max_participants INT DEFAULT 100,
  current_participants INT DEFAULT 0,
  status VARCHAR(20) DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED')),
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  registration_date TIMESTAMPTZ DEFAULT NOW(),
  status VARCHAR(20) DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'WAITLIST', 'CANCELLED')),
  notes TEXT,
  UNIQUE(event_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.job_vacancies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  poster_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  requirements TEXT[] DEFAULT '{}',
  location VARCHAR(255) NOT NULL,
  employment_type public.job_type NOT NULL DEFAULT 'Internship',
  salary_range VARCHAR(100),
  deadline DATE,
  application_url TEXT,
  status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID REFERENCES public.job_vacancies(id) ON DELETE CASCADE,
  applicant_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  resume_url TEXT,
  cover_note TEXT,
  status VARCHAR(20) DEFAULT 'APPLIED' CHECK (status IN ('APPLIED', 'REVIEWING', 'SHORTLISTED', 'REJECTED')),
  applied_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.saved_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.job_vacancies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, job_id)
);

CREATE TABLE IF NOT EXISTS public.saved_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, event_id)
);

CREATE TABLE IF NOT EXISTS public.mentorship_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  mentor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  preferred_schedule VARCHAR(255),
  status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(30) NOT NULL CHECK (type IN ('CONNECTION', 'EVENT', 'JOB', 'MENTORSHIP', 'SYSTEM')),
  link TEXT,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'REVIEWED', 'DISMISSED')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.follows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (sender_id <> recipient_id)
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auth_user_id UUID,
  ADD COLUMN IF NOT EXISTS cover_url TEXT,
  ADD COLUMN IF NOT EXISTS location VARCHAR(255),
  ADD COLUMN IF NOT EXISTS industry VARCHAR(255),
  ADD COLUMN IF NOT EXISTS interests TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_innovator BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS project_title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS achievement TEXT,
  ADD COLUMN IF NOT EXISTS activity_indicator VARCHAR(255),
  ADD COLUMN IF NOT EXISTS requested_role public.user_role NOT NULL DEFAULT 'STUDENT',
  ADD COLUMN IF NOT EXISTS verification_status public.profile_verification_status NOT NULL DEFAULT 'UNVERIFIED';

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS faculty VARCHAR(255),
  ADD COLUMN IF NOT EXISTS agenda TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.job_vacancies
  ADD COLUMN IF NOT EXISTS work_mode VARCHAR(20),
  ADD COLUMN IF NOT EXISTS faculty VARCHAR(255);

ALTER TABLE public.faculties
  ADD COLUMN IF NOT EXISTS short_name VARCHAR(50),
  ADD COLUMN IF NOT EXISTS category_key VARCHAR(100),
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS accent_color VARCHAR(20),
  ADD COLUMN IF NOT EXISTS featured_communities TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_auth_user_id_fkey'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_auth_user_id_fkey
      FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_requested_role_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_requested_role_check
      CHECK (requested_role <> 'ADMIN');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'job_vacancies_work_mode_check'
  ) THEN
    ALTER TABLE public.job_vacancies
      ADD CONSTRAINT job_vacancies_work_mode_check
      CHECK (work_mode IS NULL OR work_mode IN ('Remote', 'Hybrid', 'On-site'));
  END IF;
END $$;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_email_role_domain_check;

UPDATE public.profiles
SET email = split_part(email, '@', 1) || CASE
  WHEN role = 'ADMIN' THEN '@admin.com'
  WHEN role = 'LECTURER' THEN '@lecture.com'
  WHEN role = 'ALUMNI' THEN '@alumni.com'
  ELSE '@student.com'
END
WHERE NOT (
  (role = 'ADMIN' AND email ~* '@admin\.com$') OR
  (role = 'ALUMNI' AND email ~* '@alumni\.com$') OR
  (role = 'LECTURER' AND email ~* '@lecture\.com$') OR
  (role = 'STUDENT' AND email ~* '@student\.com$') OR
  (
    role = 'STUDENT'
    AND requested_role = 'LECTURER'
    AND verification_status = 'PENDING'
    AND email ~* '@lecture\.com$'
  )
);

-- Existing alumni accounts keep working after the domain change only when Auth
-- and the email identity move to the same address as the profile.
UPDATE auth.users AS u
SET email = p.email,
    updated_at = NOW()
FROM public.profiles AS p
WHERE p.auth_user_id = u.id
  AND p.role = 'ALUMNI'
  AND u.email ~* '@student\.com$';

UPDATE auth.identities AS i
SET identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(p.email), true),
    provider_id = p.email,
    updated_at = NOW()
FROM public.profiles AS p
WHERE i.user_id = p.auth_user_id
  AND p.role = 'ALUMNI'
  AND i.provider = 'email'
  AND i.provider_id ~* '@student\.com$';

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_email_role_domain_check
  CHECK (
    (role = 'ADMIN' AND email ~* '@admin\.com$') OR
    (role = 'ALUMNI' AND email ~* '@alumni\.com$') OR
    (role = 'LECTURER' AND email ~* '@lecture\.com$') OR
    (role = 'STUDENT' AND email ~* '@student\.com$') OR
    (
      role = 'STUDENT'
      AND requested_role = 'LECTURER'
      AND verification_status = 'PENDING'
      AND email ~* '@lecture\.com$'
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS profiles_auth_user_id_key
  ON public.profiles(auth_user_id) WHERE auth_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS job_applications_job_applicant_key
  ON public.job_applications(job_id, applicant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_faculty ON public.profiles(faculty);
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_id ON public.profiles(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_events_date ON public.events(event_date);
CREATE INDEX IF NOT EXISTS idx_events_category ON public.events(category);
CREATE INDEX IF NOT EXISTS idx_jobs_type ON public.job_vacancies(employment_type);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_connection_requests_receiver_status
  ON public.connection_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_event_registrations_user ON public.event_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_requests_mentor_status
  ON public.mentorship_requests(mentor_id, status);
CREATE INDEX IF NOT EXISTS idx_follows_following ON public.follows(following_id);
CREATE INDEX IF NOT EXISTS idx_messages_participants ON public.messages(sender_id, recipient_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.profiles WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE auth_user_id = auth.uid() AND role = 'ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an administrator can change a user role';
  END IF;
  IF NEW.verification_status IS DISTINCT FROM OLD.verification_status AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an administrator can update verification status';
  END IF;
  IF NEW.requested_role = 'ADMIN' THEN
    RAISE EXCEPTION 'Administrator access cannot be requested';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email ~* '@admin\.com$' THEN
    UPDATE public.profiles
    SET auth_user_id = NEW.id, updated_at = NOW()
    WHERE email = NEW.email AND role = 'ADMIN' AND auth_user_id IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Administrator accounts must be provisioned by an administrator';
    END IF;
    RETURN NEW;
  END IF;

  INSERT INTO public.profiles (
    id,
    auth_user_id,
    full_name,
    email,
    role,
    requested_role,
    verification_status,
    university,
    faculty,
    major,
    student_id,
    enrollment_year,
    expected_graduation_year,
    graduation_year,
    current_company,
    current_position,
    department,
    lecturer_id
  )
  VALUES (
    NEW.id,
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'STUDENT',
    CASE NEW.raw_user_meta_data ->> 'requested_role'
      WHEN 'ALUMNI' THEN 'ALUMNI'::public.user_role
      WHEN 'LECTURER' THEN 'LECTURER'::public.user_role
      ELSE 'STUDENT'::public.user_role
    END,
    CASE NEW.raw_user_meta_data ->> 'requested_role'
      WHEN 'ALUMNI' THEN 'PENDING'::public.profile_verification_status
      WHEN 'LECTURER' THEN 'PENDING'::public.profile_verification_status
      ELSE 'VERIFIED'::public.profile_verification_status
    END,
    COALESCE(NEW.raw_user_meta_data ->> 'university', 'Universitas Indonesia'),
    NULLIF(NEW.raw_user_meta_data ->> 'faculty', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'major', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'student_id', ''),
    CASE
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'enrollment_year', '') ~ '^[0-9]{4}$'
        THEN (NEW.raw_user_meta_data ->> 'enrollment_year')::INTEGER
      ELSE NULL
    END,
    CASE
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'expected_graduation_year', '') ~ '^[0-9]{4}$'
        THEN (NEW.raw_user_meta_data ->> 'expected_graduation_year')::INTEGER
      ELSE NULL
    END,
    CASE
      WHEN COALESCE(NEW.raw_user_meta_data ->> 'graduation_year', '') ~ '^[0-9]{4}$'
        THEN (NEW.raw_user_meta_data ->> 'graduation_year')::INTEGER
      ELSE NULL
    END,
    NULLIF(NEW.raw_user_meta_data ->> 'current_company', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'current_position', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'department', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'lecturer_id', '')
  )
  ON CONFLICT (email) DO UPDATE
    SET auth_user_id = EXCLUDED.auth_user_id,
        updated_at = NOW()
    WHERE public.profiles.auth_user_id IS NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS profiles_prevent_role_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_escalation();

DROP TRIGGER IF EXISTS events_set_updated_at ON public.events;
CREATE TRIGGER events_set_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS job_vacancies_set_updated_at ON public.job_vacancies;
CREATE TRIGGER job_vacancies_set_updated_at
  BEFORE UPDATE ON public.job_vacancies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS connection_requests_set_updated_at ON public.connection_requests;
CREATE TRIGGER connection_requests_set_updated_at
  BEFORE UPDATE ON public.connection_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS mentorship_requests_set_updated_at ON public.mentorship_requests;
CREATE TRIGGER mentorship_requests_set_updated_at
  BEFORE UPDATE ON public.mentorship_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_for_auth_user();

ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_vacancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public universities are viewable by everyone" ON public.universities;
CREATE POLICY "Public universities are viewable by everyone" ON public.universities
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public faculties are viewable by everyone" ON public.faculties;
CREATE POLICY "Public faculties are viewable by everyone" ON public.faculties
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public departments are viewable by everyone" ON public.departments;
CREATE POLICY "Public departments are viewable by everyone" ON public.departments
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;
CREATE POLICY "Users can create their own profile" ON public.profiles
  FOR INSERT WITH CHECK (
    (auth_user_id = auth.uid() AND role = 'STUDENT') OR public.is_admin()
  );
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE USING (auth_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Connections are visible to participants" ON public.connections;
CREATE POLICY "Connections are visible to participants" ON public.connections
  FOR SELECT USING (
    user_id = public.current_profile_id() OR connected_user_id = public.current_profile_id()
  );
DROP POLICY IF EXISTS "Users can create their connections" ON public.connections;
CREATE POLICY "Users can create their connections" ON public.connections
  FOR INSERT WITH CHECK (
    user_id = public.current_profile_id() OR connected_user_id = public.current_profile_id()
  );

DROP POLICY IF EXISTS "Connection requests are visible to participants" ON public.connection_requests;
CREATE POLICY "Connection requests are visible to participants" ON public.connection_requests
  FOR SELECT USING (
    sender_id = public.current_profile_id() OR receiver_id = public.current_profile_id()
  );
DROP POLICY IF EXISTS "Users can send connection requests" ON public.connection_requests;
CREATE POLICY "Users can send connection requests" ON public.connection_requests
  FOR INSERT WITH CHECK (sender_id = public.current_profile_id());
DROP POLICY IF EXISTS "Recipients can respond to connection requests" ON public.connection_requests;
CREATE POLICY "Recipients can respond to connection requests" ON public.connection_requests
  FOR UPDATE USING (receiver_id = public.current_profile_id())
  WITH CHECK (receiver_id = public.current_profile_id());

DROP POLICY IF EXISTS "Public companies are viewable by everyone" ON public.companies;
CREATE POLICY "Public companies are viewable by everyone" ON public.companies
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Authenticated members can add companies" ON public.companies;
CREATE POLICY "Authenticated members can add companies" ON public.companies
  FOR INSERT WITH CHECK (public.current_profile_id() IS NOT NULL);

DROP POLICY IF EXISTS "Events are viewable by everyone" ON public.events;
CREATE POLICY "Events are viewable by everyone" ON public.events
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Authorized users can insert events" ON public.events;
CREATE POLICY "Authorized users can insert events" ON public.events
  FOR INSERT WITH CHECK (organizer_id = public.current_profile_id());
DROP POLICY IF EXISTS "Owners and admins can update events" ON public.events;
CREATE POLICY "Owners and admins can update events" ON public.events
  FOR UPDATE USING (organizer_id = public.current_profile_id() OR public.is_admin())
  WITH CHECK (organizer_id = public.current_profile_id() OR public.is_admin());
DROP POLICY IF EXISTS "Owners and admins can delete events" ON public.events;
CREATE POLICY "Owners and admins can delete events" ON public.events
  FOR DELETE USING (organizer_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "Users manage their event registrations" ON public.event_registrations;
CREATE POLICY "Users manage their event registrations" ON public.event_registrations
  FOR ALL USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "Jobs are viewable by everyone" ON public.job_vacancies;
CREATE POLICY "Jobs are viewable by everyone" ON public.job_vacancies
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Users can publish their jobs" ON public.job_vacancies;
CREATE POLICY "Users can publish their jobs" ON public.job_vacancies
  FOR INSERT WITH CHECK (poster_id = public.current_profile_id());
DROP POLICY IF EXISTS "Owners and admins can update jobs" ON public.job_vacancies;
CREATE POLICY "Owners and admins can update jobs" ON public.job_vacancies
  FOR UPDATE USING (poster_id = public.current_profile_id() OR public.is_admin())
  WITH CHECK (poster_id = public.current_profile_id() OR public.is_admin());
DROP POLICY IF EXISTS "Owners and admins can delete jobs" ON public.job_vacancies;
CREATE POLICY "Owners and admins can delete jobs" ON public.job_vacancies
  FOR DELETE USING (poster_id = public.current_profile_id() OR public.is_admin());

DROP POLICY IF EXISTS "Users manage their applications" ON public.job_applications;
CREATE POLICY "Users manage their applications" ON public.job_applications
  FOR ALL USING (applicant_id = public.current_profile_id())
  WITH CHECK (applicant_id = public.current_profile_id());

DROP POLICY IF EXISTS "Users manage their saved jobs" ON public.saved_jobs;
CREATE POLICY "Users manage their saved jobs" ON public.saved_jobs
  FOR ALL USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "Users manage their saved events" ON public.saved_events;
CREATE POLICY "Users manage their saved events" ON public.saved_events
  FOR ALL USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "Mentorship requests are visible to participants" ON public.mentorship_requests;
CREATE POLICY "Mentorship requests are visible to participants" ON public.mentorship_requests
  FOR SELECT USING (
    student_id = public.current_profile_id() OR mentor_id = public.current_profile_id()
  );
DROP POLICY IF EXISTS "Students can request mentorship" ON public.mentorship_requests;
CREATE POLICY "Students can request mentorship" ON public.mentorship_requests
  FOR INSERT WITH CHECK (student_id = public.current_profile_id());
DROP POLICY IF EXISTS "Mentors can respond to mentorship requests" ON public.mentorship_requests;
CREATE POLICY "Mentors can respond to mentorship requests" ON public.mentorship_requests
  FOR UPDATE USING (mentor_id = public.current_profile_id())
  WITH CHECK (mentor_id = public.current_profile_id());

DROP POLICY IF EXISTS "Notifications viewable by owner" ON public.notifications;
CREATE POLICY "Notifications viewable by owner" ON public.notifications
  FOR SELECT USING (user_id = public.current_profile_id());
DROP POLICY IF EXISTS "Owners can update notifications" ON public.notifications;
CREATE POLICY "Owners can update notifications" ON public.notifications
  FOR UPDATE USING (user_id = public.current_profile_id())
  WITH CHECK (user_id = public.current_profile_id());

DROP POLICY IF EXISTS "Users can create reports" ON public.reports;
CREATE POLICY "Users can create reports" ON public.reports
  FOR INSERT WITH CHECK (reporter_id = public.current_profile_id());
DROP POLICY IF EXISTS "Reporters and admins can view reports" ON public.reports;
CREATE POLICY "Reporters and admins can view reports" ON public.reports
  FOR SELECT USING (reporter_id = public.current_profile_id() OR public.is_admin());
DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports" ON public.reports
  FOR UPDATE USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
CREATE POLICY "Follows are viewable by everyone" ON public.follows
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "Users can follow other members" ON public.follows;
CREATE POLICY "Users can follow other members" ON public.follows
  FOR INSERT WITH CHECK (follower_id = public.current_profile_id());
DROP POLICY IF EXISTS "Users can unfollow other members" ON public.follows;
CREATE POLICY "Users can unfollow other members" ON public.follows
  FOR DELETE USING (follower_id = public.current_profile_id());

DROP POLICY IF EXISTS "Messages are visible to participants" ON public.messages;
CREATE POLICY "Messages are visible to participants" ON public.messages
  FOR SELECT USING (
    sender_id = public.current_profile_id() OR recipient_id = public.current_profile_id()
  );
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
CREATE POLICY "Members can send messages" ON public.messages
  FOR INSERT WITH CHECK (sender_id = public.current_profile_id());
DROP POLICY IF EXISTS "Recipients can mark messages as read" ON public.messages;
CREATE POLICY "Recipients can mark messages as read" ON public.messages
  FOR UPDATE USING (recipient_id = public.current_profile_id())
  WITH CHECK (recipient_id = public.current_profile_id());

COMMIT;

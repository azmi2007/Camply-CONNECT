-- Role-specific email domains and password-enabled seed accounts.
-- Passwords stay in auth.users; public.profiles only stores the linked identity.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- This migration writes canonical seed roles and verification states without a
-- signed-in admin JWT, so the escalation guard is paused for this transaction.
ALTER TABLE public.profiles DISABLE TRIGGER profiles_prevent_role_escalation;

-- auth.users is owned by Supabase, so pause its profile trigger by replacing
-- the function instead of altering the table.
CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN NEW;
END;
$$;

UPDATE public.profiles
SET email = split_part(email, '@', 1) || CASE
  WHEN role = 'ADMIN' THEN '@admin.com'
  WHEN role = 'LECTURER' THEN '@lecture.com'
  WHEN role IN ('STUDENT', 'ALUMNI')
    AND NOT (requested_role = 'LECTURER' AND verification_status = 'PENDING' AND email ~* '@lecture\.com$')
    THEN '@student.com'
  ELSE email
END
WHERE NOT (
  (role = 'ADMIN' AND email ~* '@admin\.com$') OR
  (role IN ('STUDENT', 'ALUMNI') AND email ~* '@student\.com$') OR
  (role = 'LECTURER' AND email ~* '@lecture\.com$') OR
  (
    role = 'STUDENT'
    AND requested_role = 'LECTURER'
    AND verification_status = 'PENDING'
    AND email ~* '@lecture\.com$'
  )
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_email_role_domain_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_email_role_domain_check
      CHECK (
        (role = 'ADMIN' AND email ~* '@admin\.com$') OR
        (role = 'ALUMNI' AND email ~* '@student\.com$') OR
        (role = 'LECTURER' AND email ~* '@lecture\.com$') OR
        (role = 'STUDENT' AND email ~* '@student\.com$') OR
        (
          role = 'STUDENT'
          AND requested_role = 'LECTURER'
          AND verification_status = 'PENDING'
          AND email ~* '@lecture\.com$'
        )
      );
  END IF;
END $$;

-- Remove duplicates left by a partially applied earlier attempt, if any.
DELETE FROM public.profiles
WHERE email IN (
  'alex.student@student.com',
  'sarah.alumni@student.com',
  'marcus.lecturer@lecture.com',
  'admin@admin.com',
  'david.chen@student.com',
  'maya.putri@student.com'
)
AND id NOT IN (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::UUID,
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::UUID,
  'cccccccc-cccc-cccc-cccc-cccccccccccc'::UUID,
  'dddddddd-dddd-dddd-dddd-dddddddddddd'::UUID,
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::UUID,
  'ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID
);

-- Seed profiles must exist before auth users so the profile trigger only links them.
INSERT INTO public.profiles (id, full_name, email, role, verification_status)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Alex Rivera', 'alex.student@student.com', 'STUDENT', 'VERIFIED'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Sarah Jenkins', 'sarah.alumni@student.com', 'ALUMNI', 'VERIFIED'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'Dr. Marcus Vance', 'marcus.lecturer@lecture.com', 'LECTURER', 'VERIFIED'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'Elena Rostova', 'admin@admin.com', 'ADMIN', 'VERIFIED'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'David Chen', 'david.chen@student.com', 'ALUMNI', 'VERIFIED'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'Maya Putri', 'maya.putri@student.com', 'STUDENT', 'VERIFIED')
ON CONFLICT (id) DO UPDATE
SET
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  verification_status = EXCLUDED.verification_status,
  updated_at = NOW();

WITH seed_accounts(id, full_name, email, role, password) AS (
  VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::UUID, 'Alex Rivera', 'alex.student@student.com', 'STUDENT', 'student123'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::UUID, 'Sarah Jenkins', 'sarah.alumni@student.com', 'ALUMNI', 'alumni123'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc'::UUID, 'Dr. Marcus Vance', 'marcus.lecturer@lecture.com', 'LECTURER', 'lecturer123'),
    ('dddddddd-dddd-dddd-dddd-dddddddddddd'::UUID, 'Elena Rostova', 'admin@admin.com', 'ADMIN', 'admin123'),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::UUID, 'David Chen', 'david.chen@student.com', 'ALUMNI', 'alumni123'),
    ('ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID, 'Maya Putri', 'maya.putri@student.com', 'STUDENT', 'student123')
)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  invited_at,
  confirmation_token,
  confirmation_sent_at,
  recovery_token,
  recovery_sent_at,
  email_change_token_new,
  email_change,
  email_change_sent_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at,
  phone,
  phone_confirmed_at,
  phone_change,
  phone_change_token,
  phone_change_sent_at,
  email_change_token_current,
  email_change_confirm_status,
  banned_until,
  reauthentication_token,
  reauthentication_sent_at,
  is_sso_user,
  deleted_at
)
SELECT
  '00000000-0000-0000-0000-000000000000'::UUID,
  id,
  'authenticated',
  'authenticated',
  email,
  crypt(password, gen_salt('bf')),
  NOW(),
  NOW(),
  '',
  NOW(),
  '',
  NOW(),
  '',
  '',
  NOW(),
  NOW(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
  jsonb_build_object('full_name', full_name, 'requested_role', role),
  FALSE,
  NOW(),
  NOW(),
  NULL,
  NULL,
  '',
  '',
  NULL,
  '',
  0,
  NULL,
  '',
  NULL,
  FALSE,
  NULL
FROM seed_accounts
ON CONFLICT (id) DO NOTHING;

-- The seed trigger stays off, so link the prepared profiles to their Auth users here.
UPDATE public.profiles AS p
SET auth_user_id = au.id, updated_at = NOW()
FROM auth.users AS au
WHERE au.email = p.email
  AND p.auth_user_id IS NULL;

WITH seed_accounts(id, email) AS (
  VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::UUID, 'alex.student@student.com'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::UUID, 'sarah.alumni@student.com'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc'::UUID, 'marcus.lecturer@lecture.com'),
    ('dddddddd-dddd-dddd-dddd-dddddddddddd'::UUID, 'admin@admin.com'),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::UUID, 'david.chen@student.com'),
    ('ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID, 'maya.putri@student.com')
)
INSERT INTO auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT
  gen_random_uuid(),
  id,
  jsonb_build_object('sub', id::TEXT, 'email', email, 'email_verified', TRUE),
  'email',
  email,
  NOW(),
  NOW(),
  NOW()
FROM seed_accounts
ON CONFLICT (provider_id, provider) DO NOTHING;

-- Redefine the signup trigger in this migration so existing databases do not
-- depend on edits made to an earlier, already-applied migration file.
CREATE OR REPLACE FUNCTION public.create_profile_for_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.email ~* '@admin\.com$' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE email = NEW.email AND role = 'ADMIN'
    ) THEN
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

ALTER TABLE public.profiles ENABLE TRIGGER profiles_prevent_role_escalation;

COMMIT;

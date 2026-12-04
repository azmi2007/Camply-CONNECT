-- CAMPLY authentication, role verification, and administrative permissions.
-- Existing profiles and their IDs are retained. profiles.role remains a
-- compatibility field only; user_roles is the authorization source of truth.

BEGIN;

CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
ALTER EXTENSION pgcrypto SET SCHEMA extensions;

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('STUDENT', 'ALUMNI', 'LECTURER', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.verification_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('ACTIVE', 'SUSPENDED', 'DISABLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status public.account_status NOT NULL DEFAULT 'ACTIVE';

-- Remove legacy fixed-domain email constraint so institutional emails and
-- invitation-based lecturer signups work across all universities.
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_email_role_domain_check;

-- Keep profiles.auth_user_id synchronized with profiles.id when matching auth.users exist.
UPDATE public.profiles p
SET auth_user_id = p.id
WHERE p.auth_user_id IS NULL
  AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.id);

DO $$ BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_auth_user_fk
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  verification_status public.verification_status NOT NULL DEFAULT 'PENDING',
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  rejection_reason TEXT,
  suspended_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  suspended_at TIMESTAMPTZ,
  suspension_reason TEXT,
  UNIQUE (user_id, role),
  CHECK (
    (verification_status = 'REJECTED' AND rejection_reason IS NOT NULL)
    OR verification_status <> 'REJECTED'
  ),
  CHECK (
    (verification_status = 'SUSPENDED' AND suspended_at IS NOT NULL)
    OR verification_status <> 'SUSPENDED'
  )
);

CREATE INDEX IF NOT EXISTS user_roles_user_status_idx
  ON public.user_roles (user_id, verification_status);
CREATE INDEX IF NOT EXISTS user_roles_status_role_idx
  ON public.user_roles (verification_status, role);

-- Backfill legacy role assignments, preserving already-verified profiles while
-- keeping unverified or pending accounts in PENDING until reviewed.
INSERT INTO public.user_roles (user_id, role, verification_status, assigned_at, verified_at)
SELECT
  id,
  role::text::public.app_role,
  CASE
    WHEN verification_status::text = 'VERIFIED' THEN 'APPROVED'::public.verification_status
    ELSE 'PENDING'::public.verification_status
  END,
  COALESCE(created_at, now()),
  CASE
    WHEN verification_status::text = 'VERIFIED' THEN COALESCE(updated_at, created_at, now())
    ELSE NULL
  END
FROM public.profiles
WHERE role IS NOT NULL
ON CONFLICT (user_id, role) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.student_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id TEXT UNIQUE,
  faculty TEXT,
  department TEXT,
  enrollment_year INTEGER,
  expected_graduation_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.alumni_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  alumni_id TEXT UNIQUE,
  nim TEXT UNIQUE,
  faculty TEXT,
  department TEXT,
  graduation_year INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lecturer_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  lecturer_id TEXT UNIQUE,
  faculty TEXT,
  department TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.student_profiles (user_id, student_id, faculty, department, enrollment_year, expected_graduation_year)
SELECT id, student_id, faculty, major, enrollment_year, expected_graduation_year
FROM public.profiles
WHERE role = 'STUDENT'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.alumni_profiles (user_id, alumni_id, nim, faculty, department, graduation_year)
SELECT id, NULL, student_id, faculty, major, graduation_year
FROM public.profiles
WHERE role = 'ALUMNI'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.lecturer_profiles (user_id, lecturer_id, faculty, department)
SELECT id, lecturer_id, faculty, department
FROM public.profiles
WHERE role = 'LECTURER'
ON CONFLICT (user_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.admin_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (permission IN (
    'admin.dashboard',
    'admin.manage',
    'verification.review',
    'content.moderate',
    'analytics.read',
    'settings.manage',
    'users.read',
    'users.manage'
  )),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, permission)
);

CREATE INDEX IF NOT EXISTS admin_permissions_user_idx
  ON public.admin_permissions (user_id, permission);

CREATE TABLE IF NOT EXISTS public.verification_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_role_id UUID REFERENCES public.user_roles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  previous_status public.verification_status,
  new_status public.verification_status,
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.account_status_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status public.account_status NOT NULL,
  new_status public.account_status NOT NULL,
  performed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS verification_audit_role_created_idx
  ON public.verification_audit_logs (user_role_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.lecturer_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash BYTEA NOT NULL UNIQUE,
  intended_role public.app_role NOT NULL DEFAULT 'LECTURER' CHECK (intended_role = 'LECTURER'),
  invited_email TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS lecturer_invitations_expiry_idx
  ON public.lecturer_invitations (expires_at)
  WHERE used_at IS NULL AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  setting_key TEXT NOT NULL,
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, setting_key)
);

CREATE TABLE IF NOT EXISTS public.auth_identifier_rate_limits (
  rate_key_hash TEXT PRIMARY KEY CHECK (length(rate_key_hash) = 64),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count > 0)
);
ALTER TABLE public.auth_identifier_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_identifier_rate_limits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_active_role(required_role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND ur.role = required_role
      AND ur.verification_status = 'APPROVED'
      AND p.account_status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_profile_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT id
  FROM public.profiles
  WHERE id = auth.uid() OR auth_user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_active_role('ADMIN'::public.app_role);
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(required_permission TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_permissions ap
    JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
    JOIN public.profiles p ON p.id = ap.user_id
    WHERE ap.user_id = auth.uid()
      AND (
        ap.permission = required_permission
        OR ap.permission = 'admin.manage'
        OR (required_permission = 'users.read' AND ap.permission = 'users.manage')
      )
      AND ur.verification_status = 'APPROVED'
      AND p.account_status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.consume_identifier_login_attempt(rate_key_hash_value TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  current_attempt_count INTEGER;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF rate_key_hash_value IS NULL OR length(rate_key_hash_value) <> 64 THEN
    RAISE EXCEPTION 'Invalid rate limit key';
  END IF;

  INSERT INTO public.auth_identifier_rate_limits (rate_key_hash)
  VALUES (rate_key_hash_value)
  ON CONFLICT (rate_key_hash) DO UPDATE
  SET window_started_at = CASE
        WHEN now() - public.auth_identifier_rate_limits.window_started_at > INTERVAL '10 minutes'
          THEN now()
        ELSE public.auth_identifier_rate_limits.window_started_at
      END,
      attempt_count = CASE
        WHEN now() - public.auth_identifier_rate_limits.window_started_at > INTERVAL '10 minutes'
          THEN 1
        ELSE public.auth_identifier_rate_limits.attempt_count + 1
      END
  RETURNING attempt_count INTO current_attempt_count;

  RETURN current_attempt_count <= 8;
END;
$$;

CREATE OR REPLACE FUNCTION public.on_auth_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, auth
AS $$
DECLARE
  requested_role TEXT;
  new_role public.app_role;
  invitation_token TEXT;
  invitation_id UUID;
  invitation_creator UUID;
  full_name_value TEXT;
  requested_email TEXT;
BEGIN
  requested_role := upper(COALESCE(NEW.raw_user_meta_data ->> 'requested_role', 'STUDENT'));
  requested_email := lower(COALESCE(NEW.email, ''));
  full_name_value := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');

  IF requested_role = 'LECTURER' THEN
    invitation_token := NULLIF(NEW.raw_user_meta_data ->> 'invitation_token', '');
    IF invitation_token IS NULL THEN
      RAISE EXCEPTION 'A valid lecturer invitation is required';
    END IF;

    UPDATE public.lecturer_invitations
    SET used_at = now()
    WHERE token_hash = extensions.digest(invitation_token, 'sha256')
      AND intended_role = 'LECTURER'
      AND used_at IS NULL
      AND revoked_at IS NULL
      AND expires_at > now()
      AND (invited_email IS NULL OR lower(invited_email) = requested_email)
    RETURNING id, created_by INTO invitation_id, invitation_creator;

    IF invitation_id IS NULL THEN
      RAISE EXCEPTION 'The lecturer invitation is invalid, expired, revoked, or already used';
    END IF;
    new_role := 'LECTURER';
  ELSIF requested_role IN ('STUDENT', 'ALUMNI') THEN
    new_role := requested_role::public.app_role;
  ELSE
    RAISE EXCEPTION 'Public registration does not support this role';
  END IF;

  INSERT INTO public.profiles (
    id, auth_user_id, full_name, email, role, avatar_url, bio, university, faculty, major,
    student_id, enrollment_year, expected_graduation_year, graduation_year,
    current_company, current_position, department, lecturer_id,
    requested_role, verification_status
  )
  VALUES (
    NEW.id,
    NEW.id,
    COALESCE(full_name_value, 'CAMPLY Member'),
    NEW.email,
    new_role::text::user_role,
    NULLIF(NEW.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'bio', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'university', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'faculty', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'major', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'student_id', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'enrollment_year', '')::INTEGER,
    NULLIF(NEW.raw_user_meta_data ->> 'expected_graduation_year', '')::INTEGER,
    NULLIF(NEW.raw_user_meta_data ->> 'graduation_year', '')::INTEGER,
    NULLIF(NEW.raw_user_meta_data ->> 'current_company', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'current_position', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'department', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'lecturer_id', ''),
    new_role::text::user_role,
    'PENDING'::public.profile_verification_status
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role, verification_status, assigned_by)
  VALUES (NEW.id, new_role, 'PENDING', invitation_creator)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF new_role = 'STUDENT' THEN
    INSERT INTO public.student_profiles (
      user_id, student_id, faculty, department, enrollment_year, expected_graduation_year
    )
    VALUES (
      NEW.id,
      NULLIF(NEW.raw_user_meta_data ->> 'student_id', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'faculty', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'major', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'enrollment_year', '')::INTEGER,
      NULLIF(NEW.raw_user_meta_data ->> 'expected_graduation_year', '')::INTEGER
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF new_role = 'ALUMNI' THEN
    INSERT INTO public.alumni_profiles (
      user_id, alumni_id, nim, faculty, department, graduation_year
    )
    VALUES (
      NEW.id,
      NULLIF(NEW.raw_user_meta_data ->> 'alumni_id', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'student_id', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'faculty', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'major', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'graduation_year', '')::INTEGER
    )
    ON CONFLICT (user_id) DO NOTHING;
  ELSIF new_role = 'LECTURER' THEN
    INSERT INTO public.lecturer_profiles (user_id, lecturer_id, faculty, department)
    VALUES (
      NEW.id,
      NULLIF(NEW.raw_user_meta_data ->> 'lecturer_id', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'faculty', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'department', '')
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  IF new_role = 'LECTURER' THEN
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'invitation_token'
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_user_role(
  target_user_id UUID,
  requested_role public.app_role
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  created_row public.user_roles;
  assignment_permission TEXT;
BEGIN
  assignment_permission := CASE
    WHEN requested_role = 'ADMIN' THEN 'admin.manage'
    ELSE 'users.manage'
  END;
  IF auth.uid() IS NULL OR NOT public.has_admin_permission(assignment_permission) THEN
    RAISE EXCEPTION 'Not authorized to assign this role';
  END IF;

  INSERT INTO public.user_roles (user_id, role, verification_status, assigned_by)
  VALUES (target_user_id, requested_role, 'PENDING', auth.uid())
  RETURNING * INTO created_row;

  INSERT INTO public.verification_audit_logs (
    user_role_id, action, new_status, performed_by, reason
  )
  VALUES (
    created_row.id, 'ROLE_ASSIGNED', created_row.verification_status,
    auth.uid(), requested_role::text
  );
  RETURN created_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_user_role(
  target_user_role_id UUID,
  revoke_reason TEXT
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  previous_row public.user_roles;
  updated_row public.user_roles;
  required_permission TEXT;
BEGIN
  IF NULLIF(trim(revoke_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A revocation reason is required';
  END IF;
  SELECT * INTO previous_row
  FROM public.user_roles
  WHERE id = target_user_role_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role assignment not found';
  END IF;

  required_permission := CASE
    WHEN previous_row.role = 'ADMIN' THEN 'admin.manage'
    ELSE 'users.manage'
  END;
  IF auth.uid() IS NULL OR NOT public.has_admin_permission(required_permission) THEN
    RAISE EXCEPTION 'Not authorized to revoke this role';
  END IF;
  IF previous_row.role = 'ADMIN'
    AND previous_row.verification_status = 'APPROVED'
    AND EXISTS (
      SELECT 1 FROM public.admin_permissions
      WHERE user_id = previous_row.user_id AND permission = 'admin.manage'
    )
    AND (
      SELECT count(*)
      FROM public.admin_permissions ap
      JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
      JOIN public.profiles p ON p.id = ap.user_id
      WHERE ap.permission = 'admin.manage'
        AND ur.verification_status = 'APPROVED'
        AND p.account_status = 'ACTIVE'
    ) <= 1 THEN
    RAISE EXCEPTION 'At least one active super administrator must remain';
  END IF;

  UPDATE public.user_roles
  SET verification_status = 'SUSPENDED',
      verified_by = auth.uid(),
      verified_at = now(),
      suspended_by = auth.uid(),
      suspended_at = now(),
      suspension_reason = trim(revoke_reason),
      rejection_reason = NULL
  WHERE id = target_user_role_id
  RETURNING * INTO updated_row;

  INSERT INTO public.verification_audit_logs (
    user_role_id, action, previous_status, new_status, performed_by, reason
  )
  VALUES (
    updated_row.id, 'ROLE_REVOKED',
    previous_row.verification_status, updated_row.verification_status,
    auth.uid(), trim(revoke_reason)
  );
  RETURN updated_row;
END;
$$;

-- Replace legacy signup trigger so only one trigger runs on auth.users inserts.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created_camply ON auth.users;
CREATE TRIGGER on_auth_user_created_camply
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.on_auth_user_created();

CREATE OR REPLACE FUNCTION public.review_user_role(
  target_user_role_id UUID,
  next_status public.verification_status,
  review_reason TEXT DEFAULT NULL
)
RETURNS public.user_roles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  previous_row public.user_roles;
  updated_row public.user_roles;
  reviewer_id UUID := auth.uid();
BEGIN
  IF reviewer_id IS NULL OR NOT public.has_admin_permission('verification.review') THEN
    RAISE EXCEPTION 'Not authorized to review verification requests';
  END IF;
  IF next_status NOT IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Unsupported verification status';
  END IF;
  IF next_status = 'REJECTED' AND NULLIF(trim(review_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A rejection reason is required';
  END IF;
  IF next_status = 'SUSPENDED' AND NULLIF(trim(review_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A suspension reason is required';
  END IF;

  SELECT * INTO previous_row
  FROM public.user_roles
  WHERE id = target_user_role_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role assignment not found';
  END IF;
  IF previous_row.role = 'ADMIN' AND NOT public.has_admin_permission('admin.manage') THEN
    RAISE EXCEPTION 'Only a super administrator can review an ADMIN role';
  END IF;
  IF previous_row.role = 'ADMIN'
    AND previous_row.verification_status = 'APPROVED'
    AND next_status <> 'APPROVED'
    AND EXISTS (
      SELECT 1 FROM public.admin_permissions
      WHERE user_id = previous_row.user_id AND permission = 'admin.manage'
    )
    AND (
      SELECT count(*)
      FROM public.admin_permissions ap
      JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
      JOIN public.profiles p ON p.id = ap.user_id
      WHERE ap.permission = 'admin.manage'
        AND ur.verification_status = 'APPROVED'
        AND p.account_status = 'ACTIVE'
    ) <= 1 THEN
    RAISE EXCEPTION 'At least one active super administrator must remain';
  END IF;

  UPDATE public.user_roles
  SET verification_status = next_status,
      verified_by = reviewer_id,
      verified_at = now(),
      rejection_reason = CASE WHEN next_status = 'REJECTED' THEN trim(review_reason) ELSE NULL END,
      suspended_by = CASE WHEN next_status = 'SUSPENDED' THEN reviewer_id ELSE NULL END,
      suspended_at = CASE WHEN next_status = 'SUSPENDED' THEN now() ELSE NULL END,
      suspension_reason = CASE WHEN next_status = 'SUSPENDED' THEN trim(review_reason) ELSE NULL END
  WHERE id = target_user_role_id
  RETURNING * INTO updated_row;

  -- Keep legacy public directory columns on profiles synchronized with approved role decisions.
  IF next_status = 'APPROVED' THEN
    UPDATE public.profiles
    SET role = updated_row.role::text::public.user_role,
        verification_status = 'VERIFIED'::public.profile_verification_status,
        updated_at = now()
    WHERE id = updated_row.user_id;
  ELSIF next_status = 'REJECTED' AND NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = updated_row.user_id
      AND verification_status = 'APPROVED'
  ) THEN
    UPDATE public.profiles
    SET verification_status = 'REJECTED'::public.profile_verification_status,
        updated_at = now()
    WHERE id = updated_row.user_id;
  END IF;

  INSERT INTO public.verification_audit_logs (
    user_role_id, action, previous_status, new_status, performed_by, reason
  )
  VALUES (
    updated_row.id,
    'VERIFICATION_STATUS_CHANGED',
    previous_row.verification_status,
    updated_row.verification_status,
    reviewer_id,
    NULLIF(trim(review_reason), '')
  );

  RETURN updated_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_account_status(
  target_user_id UUID,
  next_status public.account_status,
  status_reason TEXT
)
RETURNS public.account_status
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  previous_status public.account_status;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_admin_permission('users.manage') THEN
    RAISE EXCEPTION 'Not authorized to manage accounts';
  END IF;
  IF next_status <> 'ACTIVE' AND NULLIF(trim(status_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required to suspend or disable an account';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user_id AND role = 'ADMIN'
  ) AND NOT public.has_admin_permission('admin.manage') THEN
    RAISE EXCEPTION 'Only a super administrator can change an administrator account';
  END IF;

  SELECT account_status INTO previous_status
  FROM public.profiles
  WHERE id = target_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account profile not found';
  END IF;
  IF next_status <> 'ACTIVE'
    AND previous_status = 'ACTIVE'
    AND EXISTS (
      SELECT 1 FROM public.admin_permissions ap
      JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
      WHERE ap.user_id = target_user_id
        AND ap.permission = 'admin.manage'
        AND ur.verification_status = 'APPROVED'
    )
    AND (
      SELECT count(*)
      FROM public.admin_permissions ap
      JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
      JOIN public.profiles p ON p.id = ap.user_id
      WHERE ap.permission = 'admin.manage'
        AND ur.verification_status = 'APPROVED'
        AND p.account_status = 'ACTIVE'
    ) <= 1 THEN
    RAISE EXCEPTION 'At least one active super administrator must remain';
  END IF;

  UPDATE public.profiles
  SET account_status = next_status,
      updated_at = now()
  WHERE id = target_user_id;

  INSERT INTO public.account_status_audit_logs (
    target_user_id, previous_status, new_status, performed_by, reason
  )
  VALUES (
    target_user_id, previous_status, next_status, auth.uid(),
    COALESCE(NULLIF(trim(status_reason), ''), 'Account reactivated')
  );
  RETURN next_status;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_own_profile(
  requested_role public.app_role,
  profile_updates JSONB,
  identity_updates JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  role_status public.verification_status;
  account_state public.account_status;
BEGIN
  IF auth.uid() IS NULL
    OR jsonb_typeof(profile_updates) IS DISTINCT FROM 'object'
    OR jsonb_typeof(identity_updates) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid profile update';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_object_keys(profile_updates) AS keys(field)
    WHERE field NOT IN (
      'full_name', 'avatar_url', 'cover_url', 'bio', 'headline', 'university', 'faculty',
      'major', 'location', 'industry', 'interests', 'skills', 'is_mentor_available',
      'mentor_expertise', 'project_title', 'achievement', 'current_company',
      'current_position', 'department', 'linkedin_url', 'github_url', 'portfolio_url'
    )
  ) THEN
    RAISE EXCEPTION 'Profile update contains protected fields';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(identity_updates) AS keys(field)
    WHERE field NOT IN (
      'student_id', 'alumni_id', 'nim', 'lecturer_id', 'enrollment_year',
      'expected_graduation_year', 'graduation_year'
    )
  ) THEN
    RAISE EXCEPTION 'Identity update contains protected fields';
  END IF;

  SELECT ur.verification_status, p.account_status
  INTO role_status, account_state
  FROM public.user_roles ur
  JOIN public.profiles p ON p.id = ur.user_id
  WHERE ur.user_id = auth.uid()
    AND ur.role = update_own_profile.requested_role;
  IF NOT FOUND OR account_state <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Role is not assigned to this active account';
  END IF;
  IF identity_updates <> '{}'::jsonb
    AND role_status NOT IN ('PENDING', 'REJECTED') THEN
    RAISE EXCEPTION 'Verified identity details cannot be changed';
  END IF;
  IF identity_updates <> '{}'::jsonb AND requested_role NOT IN ('STUDENT', 'ALUMNI', 'LECTURER') THEN
    RAISE EXCEPTION 'This role has no editable identity details';
  END IF;
  IF requested_role = 'STUDENT' AND (
    identity_updates ?| ARRAY['alumni_id', 'lecturer_id', 'graduation_year']
  ) THEN
    RAISE EXCEPTION 'Identity update does not match the STUDENT role';
  ELSIF requested_role = 'ALUMNI' AND (
    identity_updates ?| ARRAY['student_id', 'lecturer_id', 'enrollment_year', 'expected_graduation_year']
  ) THEN
    RAISE EXCEPTION 'Identity update does not match the ALUMNI role';
  ELSIF requested_role = 'LECTURER' AND (
    identity_updates ?| ARRAY['student_id', 'alumni_id', 'enrollment_year', 'expected_graduation_year', 'graduation_year']
  ) THEN
    RAISE EXCEPTION 'Identity update does not match the LECTURER role';
  END IF;

  UPDATE public.profiles
  SET full_name = COALESCE(profile_updates ->> 'full_name', full_name),
      avatar_url = CASE WHEN profile_updates ? 'avatar_url' THEN profile_updates ->> 'avatar_url' ELSE avatar_url END,
      cover_url = CASE WHEN profile_updates ? 'cover_url' THEN profile_updates ->> 'cover_url' ELSE cover_url END,
      bio = CASE WHEN profile_updates ? 'bio' THEN profile_updates ->> 'bio' ELSE bio END,
      headline = CASE WHEN profile_updates ? 'headline' THEN profile_updates ->> 'headline' ELSE headline END,
      university = CASE WHEN profile_updates ? 'university' THEN profile_updates ->> 'university' ELSE university END,
      faculty = CASE WHEN profile_updates ? 'faculty' THEN profile_updates ->> 'faculty' ELSE faculty END,
      major = CASE WHEN profile_updates ? 'major' THEN profile_updates ->> 'major' ELSE major END,
      location = CASE WHEN profile_updates ? 'location' THEN profile_updates ->> 'location' ELSE location END,
      industry = CASE WHEN profile_updates ? 'industry' THEN profile_updates ->> 'industry' ELSE industry END,
      interests = CASE
        WHEN profile_updates ? 'interests' AND jsonb_typeof(profile_updates -> 'interests') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(profile_updates -> 'interests'))
        ELSE interests
      END,
      skills = CASE
        WHEN profile_updates ? 'skills' AND jsonb_typeof(profile_updates -> 'skills') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(profile_updates -> 'skills'))
        ELSE skills
      END,
      is_mentor_available = CASE
        WHEN profile_updates ? 'is_mentor_available'
          THEN (profile_updates ->> 'is_mentor_available')::BOOLEAN
        ELSE is_mentor_available
      END,
      mentor_expertise = CASE
        WHEN profile_updates ? 'mentor_expertise' AND jsonb_typeof(profile_updates -> 'mentor_expertise') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(profile_updates -> 'mentor_expertise'))
        ELSE mentor_expertise
      END,
      project_title = CASE WHEN profile_updates ? 'project_title' THEN profile_updates ->> 'project_title' ELSE project_title END,
      achievement = CASE WHEN profile_updates ? 'achievement' THEN profile_updates ->> 'achievement' ELSE achievement END,
      current_company = CASE WHEN profile_updates ? 'current_company' THEN profile_updates ->> 'current_company' ELSE current_company END,
      current_position = CASE WHEN profile_updates ? 'current_position' THEN profile_updates ->> 'current_position' ELSE current_position END,
      department = CASE WHEN profile_updates ? 'department' THEN profile_updates ->> 'department' ELSE department END,
      linkedin_url = CASE WHEN profile_updates ? 'linkedin_url' THEN profile_updates ->> 'linkedin_url' ELSE linkedin_url END,
      github_url = CASE WHEN profile_updates ? 'github_url' THEN profile_updates ->> 'github_url' ELSE github_url END,
      portfolio_url = CASE WHEN profile_updates ? 'portfolio_url' THEN profile_updates ->> 'portfolio_url' ELSE portfolio_url END,
      updated_at = now()
  WHERE id = auth.uid();

  IF requested_role = 'STUDENT' AND (
    identity_updates <> '{}'::jsonb OR profile_updates ?| ARRAY['faculty', 'major']
  ) THEN
    UPDATE public.student_profiles
    SET student_id = CASE WHEN identity_updates ? 'student_id' THEN identity_updates ->> 'student_id' ELSE student_id END,
        enrollment_year = COALESCE(NULLIF(identity_updates ->> 'enrollment_year', '')::INTEGER, enrollment_year),
        expected_graduation_year = COALESCE(NULLIF(identity_updates ->> 'expected_graduation_year', '')::INTEGER, expected_graduation_year),
        faculty = CASE WHEN profile_updates ? 'faculty' THEN profile_updates ->> 'faculty' ELSE faculty END,
        department = CASE WHEN profile_updates ? 'major' THEN profile_updates ->> 'major' ELSE department END,
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND AND identity_updates <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Student profile not found';
    END IF;
  ELSIF requested_role = 'ALUMNI' AND (
    identity_updates <> '{}'::jsonb OR profile_updates ?| ARRAY['faculty', 'major']
  ) THEN
    UPDATE public.alumni_profiles
    SET alumni_id = CASE WHEN identity_updates ? 'alumni_id' THEN identity_updates ->> 'alumni_id' ELSE alumni_id END,
        nim = CASE WHEN identity_updates ? 'nim' THEN identity_updates ->> 'nim' ELSE nim END,
        graduation_year = COALESCE(NULLIF(identity_updates ->> 'graduation_year', '')::INTEGER, graduation_year),
        faculty = CASE WHEN profile_updates ? 'faculty' THEN profile_updates ->> 'faculty' ELSE faculty END,
        department = CASE WHEN profile_updates ? 'major' THEN profile_updates ->> 'major' ELSE department END,
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND AND identity_updates <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Alumni profile not found';
    END IF;
  ELSIF requested_role = 'LECTURER' AND (
    identity_updates <> '{}'::jsonb OR profile_updates ?| ARRAY['faculty', 'department', 'major']
  ) THEN
    UPDATE public.lecturer_profiles
    SET lecturer_id = CASE WHEN identity_updates ? 'lecturer_id' THEN identity_updates ->> 'lecturer_id' ELSE lecturer_id END,
        faculty = CASE WHEN profile_updates ? 'faculty' THEN profile_updates ->> 'faculty' ELSE faculty END,
        department = CASE
          WHEN profile_updates ? 'department' THEN profile_updates ->> 'department'
          WHEN profile_updates ? 'major' THEN profile_updates ->> 'major'
          ELSE department
        END,
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND AND identity_updates <> '{}'::jsonb THEN
      RAISE EXCEPTION 'Lecturer profile not found';
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_lecturer_invitation(
  invited_email_value TEXT DEFAULT NULL,
  valid_for INTERVAL DEFAULT INTERVAL '7 days'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
  raw_token TEXT;
  invitation_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_admin_permission('admin.manage') THEN
    RAISE EXCEPTION 'Not authorized to create lecturer invitations';
  END IF;
  IF valid_for <= INTERVAL '0 seconds' OR valid_for > INTERVAL '30 days' THEN
    RAISE EXCEPTION 'Invitation expiration must be between 1 second and 30 days';
  END IF;

  raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  INSERT INTO public.lecturer_invitations (
    token_hash, invited_email, created_by, expires_at
  )
  VALUES (
    extensions.digest(raw_token, 'sha256'),
    NULLIF(lower(trim(invited_email_value)), ''),
    auth.uid(),
    now() + valid_for
  )
  RETURNING id INTO invitation_id;
  RETURN jsonb_build_object('id', invitation_id, 'token', raw_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_lecturer_invitation(target_invitation_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_admin_permission('admin.manage') THEN
    RAISE EXCEPTION 'Not authorized to revoke lecturer invitations';
  END IF;
  UPDATE public.lecturer_invitations
  SET revoked_at = now()
  WHERE id = target_invitation_id
    AND used_at IS NULL
    AND revoked_at IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_admin_permission(
  target_user_id UUID,
  permission_value TEXT,
  should_grant BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_admin_role_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_admin_permission('admin.manage') THEN
    RAISE EXCEPTION 'Not authorized to manage administrator permissions';
  END IF;
  IF permission_value NOT IN (
    'admin.dashboard', 'admin.manage', 'verification.review', 'content.moderate',
    'analytics.read', 'settings.manage', 'users.read', 'users.manage'
  ) THEN
    RAISE EXCEPTION 'Unknown administrator permission';
  END IF;

  SELECT id INTO target_admin_role_id
  FROM public.user_roles
  WHERE user_id = target_user_id
    AND role = 'ADMIN'
    AND verification_status = 'APPROVED'
  FOR UPDATE;
  IF target_admin_role_id IS NULL THEN
    RAISE EXCEPTION 'Target user does not have an approved ADMIN role';
  END IF;
  IF NOT should_grant
    AND permission_value = 'admin.manage'
    AND EXISTS (
      SELECT 1 FROM public.admin_permissions
      WHERE user_id = target_user_id AND permission = 'admin.manage'
    )
    AND (
      SELECT count(*)
      FROM public.admin_permissions ap
      JOIN public.user_roles ur ON ur.user_id = ap.user_id AND ur.role = 'ADMIN'
      JOIN public.profiles p ON p.id = ap.user_id
      WHERE ap.permission = 'admin.manage'
        AND ur.verification_status = 'APPROVED'
        AND p.account_status = 'ACTIVE'
    ) <= 1 THEN
    RAISE EXCEPTION 'At least one active super administrator must remain';
  END IF;

  IF should_grant THEN
    INSERT INTO public.admin_permissions (user_id, permission, assigned_by)
    VALUES (target_user_id, permission_value, auth.uid())
    ON CONFLICT (user_id, permission) DO NOTHING;
  ELSE
    DELETE FROM public.admin_permissions
    WHERE user_id = target_user_id AND permission = permission_value;
  END IF;

  INSERT INTO public.verification_audit_logs (
    user_role_id, action, performed_by, reason
  )
  VALUES (
    target_admin_role_id,
    CASE WHEN should_grant THEN 'ADMIN_PERMISSION_GRANTED' ELSE 'ADMIN_PERMISSION_REVOKED' END,
    auth.uid(),
    permission_value
  );
END;
$$;

-- Replace permissive legacy policies before adding the hardened RBAC rules.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Connections are visible to participants" ON public.connections;
DROP POLICY IF EXISTS "Users can create their connections" ON public.connections;
DROP POLICY IF EXISTS "Connection requests are visible to participants" ON public.connection_requests;
DROP POLICY IF EXISTS "Users can send connection requests" ON public.connection_requests;
DROP POLICY IF EXISTS "Recipients can respond to connection requests" ON public.connection_requests;
DROP POLICY IF EXISTS "Public universities are viewable by everyone" ON public.universities;
DROP POLICY IF EXISTS "Public faculties are viewable by everyone" ON public.faculties;
DROP POLICY IF EXISTS "Public departments are viewable by everyone" ON public.departments;
DROP POLICY IF EXISTS "Public companies are viewable by everyone" ON public.companies;
DROP POLICY IF EXISTS "Authenticated members can add companies" ON public.companies;
DROP POLICY IF EXISTS "Authorized users can insert events" ON public.events;
DROP POLICY IF EXISTS "Owners and admins can update events" ON public.events;
DROP POLICY IF EXISTS "Owners and admins can delete events" ON public.events;
DROP POLICY IF EXISTS "Users manage their event registrations" ON public.event_registrations;
DROP POLICY IF EXISTS "Users can publish their jobs" ON public.job_vacancies;
DROP POLICY IF EXISTS "Owners and admins can update jobs" ON public.job_vacancies;
DROP POLICY IF EXISTS "Owners and admins can delete jobs" ON public.job_vacancies;
DROP POLICY IF EXISTS "Users manage their applications" ON public.job_applications;
DROP POLICY IF EXISTS "Users manage their saved jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "Users manage their saved events" ON public.saved_events;
DROP POLICY IF EXISTS "Mentorship requests are visible to participants" ON public.mentorship_requests;
DROP POLICY IF EXISTS "Students can request mentorship" ON public.mentorship_requests;
DROP POLICY IF EXISTS "Mentors can respond to mentorship requests" ON public.mentorship_requests;
DROP POLICY IF EXISTS "Notifications viewable by owner" ON public.notifications;
DROP POLICY IF EXISTS "Owners can update notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can create reports" ON public.reports;
DROP POLICY IF EXISTS "Reporters and admins can view reports" ON public.reports;
DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_status_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecturer_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.universities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Active profiles remain readable for public campus directories (Homepage, Community,
-- Alumni, Event Organizers, Job Posters); non-active accounts are visible only to
-- the owner or authorized administrators.
DROP POLICY IF EXISTS profiles_read_directory_or_verifiers ON public.profiles;
DROP POLICY IF EXISTS profiles_read_self_or_verifiers ON public.profiles;
CREATE POLICY profiles_read_directory_or_verifiers ON public.profiles
  FOR SELECT TO anon, authenticated
  USING (
    account_status = 'ACTIVE'
    OR id = auth.uid()
    OR public.has_admin_permission('verification.review')
    OR public.has_admin_permission('users.read')
  );
DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND account_status = 'ACTIVE')
  WITH CHECK (id = auth.uid() AND account_status = 'ACTIVE');

REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT UPDATE (
  full_name, avatar_url, cover_url, bio, headline, university, faculty, major,
  location, industry, interests, current_company, current_position, department,
  is_mentor_available, mentor_expertise, skills, linkedin_url, github_url,
  portfolio_url, updated_at
) ON public.profiles TO authenticated;
REVOKE UPDATE (role, email, student_id, lecturer_id, account_status, enrollment_year, expected_graduation_year, graduation_year) ON public.profiles FROM authenticated;

DROP POLICY IF EXISTS user_roles_read_self_or_authorized_admins ON public.user_roles;
CREATE POLICY user_roles_read_self_or_authorized_admins ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_admin_permission('verification.review')
    OR public.has_admin_permission('users.read')
  );
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;

DROP POLICY IF EXISTS student_profiles_read_owner_or_verifier ON public.student_profiles;
CREATE POLICY student_profiles_read_owner_or_verifier ON public.student_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
DROP POLICY IF EXISTS student_profiles_update_owner_before_verification ON public.student_profiles;
CREATE POLICY student_profiles_update_owner_before_verification ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'STUDENT'
        AND ur.verification_status IN ('PENDING', 'REJECTED')
    )
  )
  WITH CHECK (user_id = auth.uid());
REVOKE INSERT, DELETE ON public.student_profiles FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.student_profiles TO authenticated;

DROP POLICY IF EXISTS alumni_profiles_read_owner_or_verifier ON public.alumni_profiles;
CREATE POLICY alumni_profiles_read_owner_or_verifier ON public.alumni_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
DROP POLICY IF EXISTS alumni_profiles_update_owner_before_verification ON public.alumni_profiles;
CREATE POLICY alumni_profiles_update_owner_before_verification ON public.alumni_profiles
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'ALUMNI'
        AND ur.verification_status IN ('PENDING', 'REJECTED')
    )
  )
  WITH CHECK (user_id = auth.uid());
REVOKE INSERT, DELETE ON public.alumni_profiles FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.alumni_profiles TO authenticated;

DROP POLICY IF EXISTS lecturer_profiles_read_owner_or_verifier ON public.lecturer_profiles;
CREATE POLICY lecturer_profiles_read_owner_or_verifier ON public.lecturer_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
DROP POLICY IF EXISTS lecturer_profiles_update_owner_before_verification ON public.lecturer_profiles;
CREATE POLICY lecturer_profiles_update_owner_before_verification ON public.lecturer_profiles
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid() AND ur.role = 'LECTURER'
        AND ur.verification_status IN ('PENDING', 'REJECTED')
    )
  )
  WITH CHECK (user_id = auth.uid());
REVOKE INSERT, DELETE ON public.lecturer_profiles FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.lecturer_profiles TO authenticated;

DROP POLICY IF EXISTS admin_permissions_read_self_or_super_admin ON public.admin_permissions;
CREATE POLICY admin_permissions_read_self_or_super_admin ON public.admin_permissions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('admin.manage'));
REVOKE INSERT, UPDATE, DELETE ON public.admin_permissions FROM anon, authenticated;
GRANT SELECT ON public.admin_permissions TO authenticated;

DROP POLICY IF EXISTS verification_audit_read_owner_or_review_admin ON public.verification_audit_logs;
CREATE POLICY verification_audit_read_owner_or_review_admin ON public.verification_audit_logs
  FOR SELECT TO authenticated
  USING (
    public.has_admin_permission('verification.review')
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.id = verification_audit_logs.user_role_id
        AND ur.user_id = auth.uid()
    )
  );
REVOKE INSERT, UPDATE, DELETE ON public.verification_audit_logs FROM anon, authenticated;
GRANT SELECT ON public.verification_audit_logs TO authenticated;

DROP POLICY IF EXISTS account_status_audit_read_owner_or_user_manager ON public.account_status_audit_logs;
CREATE POLICY account_status_audit_read_owner_or_user_manager ON public.account_status_audit_logs
  FOR SELECT TO authenticated
  USING (
    target_user_id = auth.uid()
    OR public.has_admin_permission('users.manage')
  );
REVOKE INSERT, UPDATE, DELETE ON public.account_status_audit_logs FROM anon, authenticated;
GRANT SELECT ON public.account_status_audit_logs TO authenticated;

DROP POLICY IF EXISTS lecturer_invitations_read_admin_manager ON public.lecturer_invitations;
CREATE POLICY lecturer_invitations_read_admin_manager ON public.lecturer_invitations
  FOR SELECT TO authenticated
  USING (public.has_admin_permission('admin.manage'));
REVOKE INSERT, UPDATE, DELETE ON public.lecturer_invitations FROM anon, authenticated;
GRANT SELECT ON public.lecturer_invitations TO authenticated;

DROP POLICY IF EXISTS user_settings_read_owner ON public.user_settings;
CREATE POLICY user_settings_read_owner ON public.user_settings
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS user_settings_insert_owner ON public.user_settings;
CREATE POLICY user_settings_insert_owner ON public.user_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS user_settings_update_owner ON public.user_settings;
CREATE POLICY user_settings_update_owner ON public.user_settings
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS user_settings_delete_owner ON public.user_settings;
CREATE POLICY user_settings_delete_owner ON public.user_settings
  FOR DELETE TO authenticated USING (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;

DROP POLICY IF EXISTS faculties_read_authenticated ON public.faculties;
DROP POLICY IF EXISTS faculties_read_public ON public.faculties;
CREATE POLICY faculties_read_public ON public.faculties
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS departments_read_authenticated ON public.departments;
DROP POLICY IF EXISTS departments_read_public ON public.departments;
CREATE POLICY departments_read_public ON public.departments
  FOR SELECT TO anon, authenticated USING (true);
REVOKE INSERT, UPDATE, DELETE ON public.faculties, public.departments FROM anon, authenticated;
GRANT SELECT ON public.faculties, public.departments TO anon, authenticated;
DROP POLICY IF EXISTS universities_read_public ON public.universities;
CREATE POLICY universities_read_public ON public.universities
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS companies_read_public ON public.companies;
CREATE POLICY companies_read_public ON public.companies
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS companies_insert_verified_poster ON public.companies;
CREATE POLICY companies_insert_verified_poster ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_active_role('ALUMNI')
    OR public.has_active_role('LECTURER')
    OR public.has_admin_permission('content.moderate')
  );
GRANT SELECT ON public.universities, public.companies TO anon, authenticated;
GRANT INSERT ON public.companies TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.universities FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.companies FROM anon, authenticated;

DROP POLICY IF EXISTS connections_read_participant ON public.connections;
CREATE POLICY connections_read_participant ON public.connections
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR connected_user_id = auth.uid());
DROP POLICY IF EXISTS connections_insert_accepted_request ON public.connections;
CREATE POLICY connections_insert_accepted_request ON public.connections
  FOR INSERT TO authenticated
  WITH CHECK (
    (user_id = auth.uid() OR connected_user_id = auth.uid())
    AND user_id <> connected_user_id
    AND EXISTS (
      SELECT 1 FROM public.connection_requests cr
      WHERE (
        (cr.sender_id = user_id AND cr.receiver_id = connected_user_id)
        OR (cr.sender_id = connected_user_id AND cr.receiver_id = user_id)
      )
      AND cr.status = 'ACCEPTED'
    )
  );
DROP POLICY IF EXISTS connections_delete_owner ON public.connections;
CREATE POLICY connections_delete_owner ON public.connections
  FOR DELETE TO authenticated USING (user_id = auth.uid() OR connected_user_id = auth.uid());
REVOKE ALL ON public.connections FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.connections TO authenticated;

DROP POLICY IF EXISTS connection_requests_read_participant ON public.connection_requests;
CREATE POLICY connection_requests_read_participant ON public.connection_requests
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());
DROP POLICY IF EXISTS connection_requests_insert_sender ON public.connection_requests;
CREATE POLICY connection_requests_insert_sender ON public.connection_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND receiver_id <> auth.uid()
    AND (
      public.has_active_role('STUDENT')
      OR public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
    )
  );
DROP POLICY IF EXISTS connection_requests_update_receiver ON public.connection_requests;
CREATE POLICY connection_requests_update_receiver ON public.connection_requests
  FOR UPDATE TO authenticated
  USING (receiver_id = auth.uid())
  WITH CHECK (receiver_id = auth.uid());
REVOKE ALL ON public.connection_requests FROM anon, authenticated;
GRANT SELECT, INSERT ON public.connection_requests TO authenticated;
GRANT UPDATE (status, updated_at) ON public.connection_requests TO authenticated;

DROP POLICY IF EXISTS job_applications_read_participant ON public.job_applications;
CREATE POLICY job_applications_read_participant ON public.job_applications
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.job_vacancies j
      WHERE j.id = job_id AND j.poster_id = auth.uid()
    )
    OR public.has_admin_permission('users.read')
  );
DROP POLICY IF EXISTS job_applications_insert_applicant ON public.job_applications;
CREATE POLICY job_applications_insert_applicant ON public.job_applications
  FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND (public.has_active_role('STUDENT') OR public.has_active_role('ALUMNI'))
  );
DROP POLICY IF EXISTS job_applications_update_applicant ON public.job_applications;
CREATE POLICY job_applications_update_applicant ON public.job_applications
  FOR UPDATE TO authenticated
  USING (applicant_id = auth.uid())
  WITH CHECK (applicant_id = auth.uid() AND status = 'APPLIED');
DROP POLICY IF EXISTS job_applications_update_reviewer ON public.job_applications;
CREATE POLICY job_applications_update_reviewer ON public.job_applications
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.job_vacancies j
      WHERE j.id = job_id AND j.poster_id = auth.uid()
    )
    OR public.has_admin_permission('content.moderate')
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.job_vacancies j
      WHERE j.id = job_id AND j.poster_id = auth.uid()
    )
    OR public.has_admin_permission('content.moderate')
  );
REVOKE ALL ON public.job_applications FROM anon, authenticated;
GRANT SELECT, INSERT ON public.job_applications TO authenticated;
GRANT UPDATE (status, resume_url, cover_note) ON public.job_applications TO authenticated;

DROP POLICY IF EXISTS saved_jobs_owner ON public.saved_jobs;
CREATE POLICY saved_jobs_owner ON public.saved_jobs
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS saved_events_owner ON public.saved_events;
CREATE POLICY saved_events_owner ON public.saved_events
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.saved_jobs, public.saved_events FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_jobs, public.saved_events TO authenticated;

DROP POLICY IF EXISTS reports_read_reporter_or_moderator ON public.reports;
CREATE POLICY reports_read_reporter_or_moderator ON public.reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.has_admin_permission('content.moderate'));
DROP POLICY IF EXISTS reports_insert_reporter ON public.reports;
CREATE POLICY reports_insert_reporter ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
DROP POLICY IF EXISTS reports_update_moderator ON public.reports;
CREATE POLICY reports_update_moderator ON public.reports
  FOR UPDATE TO authenticated
  USING (public.has_admin_permission('content.moderate'))
  WITH CHECK (public.has_admin_permission('content.moderate'));
REVOKE ALL ON public.reports FROM anon, authenticated;
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT UPDATE (status) ON public.reports TO authenticated;

DROP POLICY IF EXISTS events_insert_verified_role ON public.events;
CREATE POLICY events_insert_verified_role ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (
    organizer_id = auth.uid()
    AND (
      public.has_active_role('STUDENT')
      OR public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
      OR public.has_admin_permission('content.moderate')
    )
  );
DROP POLICY IF EXISTS events_update_owner_or_moderator ON public.events;
CREATE POLICY events_update_owner_or_moderator ON public.events
  FOR UPDATE TO authenticated
  USING (
    (
      organizer_id = auth.uid()
      AND (
        public.has_active_role('STUDENT')
        OR public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  )
  WITH CHECK (
    (
      organizer_id = auth.uid()
      AND (
        public.has_active_role('STUDENT')
        OR public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  );
DROP POLICY IF EXISTS events_delete_owner_or_moderator ON public.events;
CREATE POLICY events_delete_owner_or_moderator ON public.events
  FOR DELETE TO authenticated
  USING (
    (
      organizer_id = auth.uid()
      AND (
        public.has_active_role('STUDENT')
        OR public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  );

DROP POLICY IF EXISTS jobs_insert_verified_role ON public.job_vacancies;
CREATE POLICY jobs_insert_verified_role ON public.job_vacancies
  FOR INSERT TO authenticated
  WITH CHECK (
    poster_id = auth.uid()
    AND (
      public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
      OR public.has_admin_permission('content.moderate')
    )
  );
DROP POLICY IF EXISTS jobs_update_owner_or_moderator ON public.job_vacancies;
CREATE POLICY jobs_update_owner_or_moderator ON public.job_vacancies
  FOR UPDATE TO authenticated
  USING (
    (
      poster_id = auth.uid()
      AND (
        public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  )
  WITH CHECK (
    (
      poster_id = auth.uid()
      AND (
        public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  );
DROP POLICY IF EXISTS jobs_delete_owner_or_moderator ON public.job_vacancies;
CREATE POLICY jobs_delete_owner_or_moderator ON public.job_vacancies
  FOR DELETE TO authenticated
  USING (
    (
      poster_id = auth.uid()
      AND (
        public.has_active_role('ALUMNI')
        OR public.has_active_role('LECTURER')
      )
    )
    OR public.has_admin_permission('content.moderate')
  );

DROP POLICY IF EXISTS event_registrations_read_owner ON public.event_registrations;
CREATE POLICY event_registrations_read_owner ON public.event_registrations
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS event_registrations_insert_owner ON public.event_registrations;
CREATE POLICY event_registrations_insert_owner ON public.event_registrations
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (
      public.has_active_role('STUDENT')
      OR public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
    )
  );
DROP POLICY IF EXISTS event_registrations_update_owner ON public.event_registrations;
CREATE POLICY event_registrations_update_owner ON public.event_registrations
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS event_registrations_delete_owner ON public.event_registrations;
CREATE POLICY event_registrations_delete_owner ON public.event_registrations
  FOR DELETE TO authenticated USING (user_id = auth.uid());

DROP POLICY IF EXISTS mentorship_requests_read_participant ON public.mentorship_requests;
CREATE POLICY mentorship_requests_read_participant ON public.mentorship_requests
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR mentor_id = auth.uid());
DROP POLICY IF EXISTS mentorship_requests_insert_student ON public.mentorship_requests;
CREATE POLICY mentorship_requests_insert_student ON public.mentorship_requests
  FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid() AND public.has_active_role('STUDENT'));
DROP POLICY IF EXISTS mentorship_requests_update_mentor ON public.mentorship_requests;
CREATE POLICY mentorship_requests_update_mentor ON public.mentorship_requests
  FOR UPDATE TO authenticated
  USING (
    mentor_id = auth.uid()
    AND (
      public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
    )
  )
  WITH CHECK (mentor_id = auth.uid());

DROP POLICY IF EXISTS notifications_read_owner ON public.notifications;
CREATE POLICY notifications_read_owner ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS notifications_update_owner ON public.notifications;
CREATE POLICY notifications_update_owner ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;
REVOKE UPDATE ON public.mentorship_requests FROM anon, authenticated;
GRANT UPDATE (status, updated_at) ON public.mentorship_requests TO authenticated;
REVOKE UPDATE ON public.event_registrations FROM anon, authenticated;
GRANT UPDATE (status) ON public.event_registrations TO authenticated;

REVOKE ALL ON FUNCTION public.has_active_role(public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_admin_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_role(public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.consume_identifier_login_attempt(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_identifier_login_attempt(TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.review_user_role(UUID, public.verification_status, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_account_status(UUID, public.account_status, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_own_profile(public.app_role, JSONB, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_user_role(UUID, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_user_role(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_lecturer_invitation(TEXT, INTERVAL) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.revoke_lecturer_invitation(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_admin_permission(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_user_role(UUID, public.verification_status, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_account_status(UUID, public.account_status, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_own_profile(public.app_role, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_user_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_lecturer_invitation(TEXT, INTERVAL) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_lecturer_invitation(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_admin_permission(UUID, TEXT, BOOLEAN) TO authenticated;
REVOKE ALL ON FUNCTION public.on_auth_user_created() FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN public.profiles.role IS
  'Legacy compatibility field. Authorization must use public.user_roles.';
COMMENT ON CONSTRAINT profiles_auth_user_fk ON public.profiles IS
  'NOT VALID intentionally preserves legacy profile IDs; new rows must reference auth.users.';

-- Ensure the manually created admin account has an active ADMIN role and
-- baseline admin permissions. Idempotent and scoped to this known credential.
DO $$
DECLARE
  admin_auth_id UUID;
BEGIN
  SELECT id INTO admin_auth_id
  FROM auth.users
  WHERE lower(email) = 'admin@admin.com'
  LIMIT 1;

  IF admin_auth_id IS NULL THEN
    RAISE NOTICE 'admin@admin.com not found in auth.users; skipping admin permission seed.';
    RETURN;
  END IF;

  INSERT INTO public.profiles (
    id, auth_user_id, email, full_name, role, account_status, university
  )
  VALUES (
    admin_auth_id,
    admin_auth_id,
    'admin@admin.com',
    'Platform Administrator',
    'ADMIN',
    'ACTIVE',
    'Universitas Indonesia'
  )
  ON CONFLICT (id) DO UPDATE
  SET auth_user_id = EXCLUDED.auth_user_id,
      email = EXCLUDED.email,
      role = 'ADMIN',
      account_status = 'ACTIVE',
      full_name = COALESCE(NULLIF(public.profiles.full_name, ''), EXCLUDED.full_name),
      university = COALESCE(NULLIF(public.profiles.university, ''), EXCLUDED.university),
      updated_at = NOW();

  INSERT INTO public.user_roles (user_id, role, verification_status, assigned_at, verified_at)
  VALUES (admin_auth_id, 'ADMIN', 'APPROVED', NOW(), NOW())
  ON CONFLICT (user_id, role) DO UPDATE
  SET verification_status = 'APPROVED',
      verified_at = COALESCE(public.user_roles.verified_at, NOW());

  INSERT INTO public.admin_permissions (user_id, permission)
  SELECT admin_auth_id, perm
  FROM (VALUES
    ('admin.dashboard'),
    ('admin.manage'),
    ('verification.review'),
    ('content.moderate'),
    ('analytics.read'),
    ('settings.manage'),
    ('users.read'),
    ('users.manage')
  ) AS p(perm)
  ON CONFLICT (user_id, permission) DO NOTHING;
END $$;

-- Fix permission denied for function has_admin_permission on anon reads.
-- profiles_read_directory_or_verifiers allows anon/authenticated SELECT and
-- calls has_admin_permission; anon must be able to execute it. The function
-- returns false when auth.uid() is NULL, so granting EXECUTE to anon is safe.

GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.has_active_role(public.app_role) TO anon;

COMMIT;


-- Connection and follow lifecycle notifications.
-- The notifications table is read/update-only for clients, so creation happens
-- inside SECURITY DEFINER trigger functions owned by the migration role.

BEGIN;

-- 1. Connection requests notify the receiver; responses notify the sender.
CREATE OR REPLACE FUNCTION public.notify_connection_request_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.sender_id IS NULL
      OR NEW.receiver_id IS NULL
      OR NEW.sender_id = NEW.receiver_id THEN
      RETURN NEW;
    END IF;

    SELECT COALESCE(NULLIF(trim(p.full_name), ''), 'A CAMPLY member')
      INTO actor_name
      FROM public.profiles p
      WHERE p.id = NEW.sender_id;

    INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
    VALUES (
      NEW.receiver_id,
      'New connection request',
      COALESCE(actor_name, 'A CAMPLY member') || ' wants to connect with you.',
      'CONNECTION',
      '/community?requests=1',
      false
    );

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
    AND OLD.status = 'PENDING'
    AND NEW.status IS DISTINCT FROM OLD.status
    AND NEW.sender_id IS NOT NULL
    AND NEW.receiver_id IS NOT NULL
    AND NEW.sender_id <> NEW.receiver_id THEN
    SELECT COALESCE(NULLIF(trim(p.full_name), ''), 'A CAMPLY member')
      INTO actor_name
      FROM public.profiles p
      WHERE p.id = NEW.receiver_id;

    IF NEW.status = 'ACCEPTED' THEN
      INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
      VALUES (
        NEW.sender_id,
        'Connection request accepted',
        COALESCE(actor_name, 'A CAMPLY member') || ' accepted your connection request.',
        'CONNECTION',
        '/profile/' || NEW.receiver_id,
        false
      );
    ELSIF NEW.status = 'REJECTED' THEN
      INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
      VALUES (
        NEW.sender_id,
        'Connection request declined',
        COALESCE(actor_name, 'A CAMPLY member') || ' declined your connection request.',
        'CONNECTION',
        '/community',
        false
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_connection_request_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS connection_request_notifications ON public.connection_requests;
CREATE TRIGGER connection_request_notifications
  AFTER INSERT OR UPDATE OF status ON public.connection_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_connection_request_event();

-- 2. New followers notify the followed member.
CREATE OR REPLACE FUNCTION public.notify_new_follower()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_name TEXT;
BEGIN
  IF NEW.follower_id IS NULL
    OR NEW.following_id IS NULL
    OR NEW.follower_id = NEW.following_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(trim(p.full_name), ''), 'A CAMPLY member')
    INTO actor_name
    FROM public.profiles p
    WHERE p.id = NEW.follower_id;

  INSERT INTO public.notifications (user_id, title, message, type, link, is_read)
  VALUES (
    NEW.following_id,
    'New follower',
    COALESCE(actor_name, 'A CAMPLY member') || ' started following you.',
    'CONNECTION',
    '/profile/' || NEW.follower_id,
    false
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_new_follower() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS follow_notifications ON public.follows;
CREATE TRIGGER follow_notifications
  AFTER INSERT ON public.follows
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_new_follower();

-- 3. Admins connect and follow like every other role.
DROP POLICY IF EXISTS connection_requests_insert_sender ON public.connection_requests;
CREATE POLICY connection_requests_insert_sender ON public.connection_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND receiver_id <> auth.uid()
    AND (
      public.has_active_role('STUDENT')
      OR public.has_active_role('ALUMNI')
      OR public.has_active_role('LECTURER')
      OR public.has_active_role('ADMIN')
    )
  );

-- 4. Follows and messages were missing from the hardened policy set.
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow other members" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow other members" ON public.follows;
DROP POLICY IF EXISTS follows_read_authenticated ON public.follows;
CREATE POLICY follows_read_authenticated ON public.follows
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS follows_insert_self ON public.follows;
CREATE POLICY follows_insert_self ON public.follows
  FOR INSERT TO authenticated
  WITH CHECK (follower_id = auth.uid() AND following_id <> auth.uid());
DROP POLICY IF EXISTS follows_delete_self ON public.follows;
CREATE POLICY follows_delete_self ON public.follows
  FOR DELETE TO authenticated
  USING (follower_id = auth.uid());
REVOKE ALL ON public.follows FROM anon, authenticated;
GRANT SELECT ON public.follows TO anon, authenticated;
GRANT INSERT, DELETE ON public.follows TO authenticated;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Messages are visible to participants" ON public.messages;
DROP POLICY IF EXISTS "Members can send messages" ON public.messages;
DROP POLICY IF EXISTS "Recipients can mark messages as read" ON public.messages;
DROP POLICY IF EXISTS messages_read_participant ON public.messages;
CREATE POLICY messages_read_participant ON public.messages
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR recipient_id = auth.uid());
DROP POLICY IF EXISTS messages_insert_sender ON public.messages;
CREATE POLICY messages_insert_sender ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND recipient_id <> auth.uid());
DROP POLICY IF EXISTS messages_update_recipient ON public.messages;
CREATE POLICY messages_update_recipient ON public.messages
  FOR UPDATE TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());
REVOKE ALL ON public.messages FROM anon, authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT UPDATE (is_read) ON public.messages TO authenticated;

-- 5. Notifications are delivered by triggers above, so clients stay read-only.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notifications_read_owner ON public.notifications;
CREATE POLICY notifications_read_owner ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS notifications_update_owner ON public.notifications;
CREATE POLICY notifications_update_owner ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.notifications FROM anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

-- 6. Stream the affected tables so the recipient sees the request immediately.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'connection_requests'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.connection_requests;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'connections'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.connections;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'follows'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.follows;
    END IF;
  END IF;
END;
$$;

COMMIT;

-- Live network data for profile pages.
-- Connection rows are public to signed-in members so a profile can list everyone
-- connected to it, including connections made from other accounts.

CREATE OR REPLACE FUNCTION public.get_profile_network(target_profile_id UUID)
RETURNS TABLE (related_profile_id UUID, relation TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH target_connections AS (
    SELECT CASE
      WHEN c.user_id = target_profile_id THEN c.connected_user_id
      ELSE c.user_id
    END AS related_profile_id
    FROM public.connections c
    WHERE c.user_id = target_profile_id
      OR c.connected_user_id = target_profile_id
  ),
  viewer_connections AS (
    SELECT CASE
      WHEN c.user_id = auth.uid() THEN c.connected_user_id
      ELSE c.user_id
    END AS related_profile_id
    FROM public.connections c
    WHERE c.user_id = auth.uid()
      OR c.connected_user_id = auth.uid()
  ),
  target_following AS (
    SELECT f.following_id AS related_profile_id
    FROM public.follows f
    WHERE f.follower_id = target_profile_id
  ),
  target_followers AS (
    SELECT f.follower_id AS related_profile_id
    FROM public.follows f
    WHERE f.following_id = target_profile_id
  ),
  mutual_connections AS (
    SELECT tc.related_profile_id
    FROM target_connections tc
    JOIN viewer_connections vc ON vc.related_profile_id = tc.related_profile_id
    UNION
    SELECT auth.uid()
    WHERE EXISTS (
      SELECT 1
      FROM viewer_connections vc
      WHERE vc.related_profile_id = target_profile_id
    )
  )
  SELECT tc.related_profile_id, 'CONNECTION'
  FROM target_connections tc
  WHERE tc.related_profile_id IS NOT NULL
  UNION ALL
  SELECT tf.related_profile_id, 'FOLLOWING'
  FROM target_following tf
  WHERE target_profile_id = auth.uid()
    AND tf.related_profile_id IS NOT NULL
  UNION ALL
  SELECT tf.related_profile_id, 'FOLLOWER'
  FROM target_followers tf
  WHERE target_profile_id = auth.uid()
    AND tf.related_profile_id IS NOT NULL
  UNION ALL
  SELECT mc.related_profile_id, 'MUTUAL'
  FROM mutual_connections mc
  WHERE mc.related_profile_id IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_profile_network(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_network(UUID) TO authenticated;

-- Return every account connected to a profile, regardless of who is viewing.
-- Used by the mutual/connection list on profile pages.

CREATE OR REPLACE FUNCTION public.get_profile_connections(target_profile_id UUID)
RETURNS TABLE (related_profile_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH target_connections AS (
    SELECT CASE
      WHEN c.user_id = target_profile_id THEN c.connected_user_id
      ELSE c.user_id
    END AS related_profile_id
    FROM public.connections c
    WHERE c.user_id = target_profile_id
      OR c.connected_user_id = target_profile_id
  )
  SELECT tc.related_profile_id
  FROM target_connections tc
  WHERE tc.related_profile_id IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_profile_connections(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_connections(UUID) TO authenticated;

-- Public avatar storage. Files live under <profile-id>/<filename>, and each
-- authenticated user may only write inside their own profile folder.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Avatar images are publicly readable" ON storage.objects;
CREATE POLICY "Avatar images are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
CREATE POLICY "Users can delete their own avatar"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

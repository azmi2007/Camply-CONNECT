-- CAMPLY authentication, role verification, and administrative permissions.
-- Existing profiles and their IDs are retained. profiles.role remains a
-- compatibility field only; user_roles is the authorization source of truth.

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

-- Backfill every legacy assignment without granting verification or admin access.
INSERT INTO public.user_roles (user_id, role, verification_status, assigned_at)
SELECT id, role::text::public.app_role, 'PENDING', COALESCE(created_at, now())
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
    id, full_name, email, role, avatar_url, bio, university, faculty, major,
    student_id, enrollment_year, expected_graduation_year, graduation_year,
    current_company, current_position, department, lecturer_id
  )
  VALUES (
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
    NULLIF(NEW.raw_user_meta_data ->> 'lecturer_id', '')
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
      'full_name', 'avatar_url', 'bio', 'headline', 'university', 'faculty',
      'major', 'current_company', 'current_position', 'department',
      'linkedin_url', 'github_url', 'portfolio_url'
    )
  ) THEN
    RAISE EXCEPTION 'Profile update contains protected fields';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(identity_updates) AS keys(field)
    WHERE field NOT IN (
      'student_id', 'alumni_id', 'lecturer_id', 'enrollment_year',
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
    AND ur.role = requested_role;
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
      bio = CASE WHEN profile_updates ? 'bio' THEN profile_updates ->> 'bio' ELSE bio END,
      headline = CASE WHEN profile_updates ? 'headline' THEN profile_updates ->> 'headline' ELSE headline END,
      university = CASE WHEN profile_updates ? 'university' THEN profile_updates ->> 'university' ELSE university END,
      faculty = CASE WHEN profile_updates ? 'faculty' THEN profile_updates ->> 'faculty' ELSE faculty END,
      major = CASE WHEN profile_updates ? 'major' THEN profile_updates ->> 'major' ELSE major END,
      current_company = CASE WHEN profile_updates ? 'current_company' THEN profile_updates ->> 'current_company' ELSE current_company END,
      current_position = CASE WHEN profile_updates ? 'current_position' THEN profile_updates ->> 'current_position' ELSE current_position END,
      department = CASE WHEN profile_updates ? 'department' THEN profile_updates ->> 'department' ELSE department END,
      linkedin_url = CASE WHEN profile_updates ? 'linkedin_url' THEN profile_updates ->> 'linkedin_url' ELSE linkedin_url END,
      github_url = CASE WHEN profile_updates ? 'github_url' THEN profile_updates ->> 'github_url' ELSE github_url END,
      portfolio_url = CASE WHEN profile_updates ? 'portfolio_url' THEN profile_updates ->> 'portfolio_url' ELSE portfolio_url END,
      updated_at = now()
  WHERE id = auth.uid();

  IF requested_role = 'STUDENT' AND identity_updates <> '{}'::jsonb THEN
    UPDATE public.student_profiles
    SET student_id = COALESCE(identity_updates ->> 'student_id', student_id),
        enrollment_year = COALESCE(NULLIF(identity_updates ->> 'enrollment_year', '')::INTEGER, enrollment_year),
        expected_graduation_year = COALESCE(NULLIF(identity_updates ->> 'expected_graduation_year', '')::INTEGER, expected_graduation_year),
        faculty = COALESCE(profile_updates ->> 'faculty', faculty),
        department = COALESCE(profile_updates ->> 'major', department),
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Student profile not found';
    END IF;
  ELSIF requested_role = 'ALUMNI' AND identity_updates <> '{}'::jsonb THEN
    UPDATE public.alumni_profiles
    SET alumni_id = COALESCE(identity_updates ->> 'alumni_id', alumni_id),
        nim = COALESCE(identity_updates ->> 'alumni_id', nim),
        graduation_year = COALESCE(NULLIF(identity_updates ->> 'graduation_year', '')::INTEGER, graduation_year),
        faculty = COALESCE(profile_updates ->> 'faculty', faculty),
        department = COALESCE(profile_updates ->> 'major', department),
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Alumni profile not found';
    END IF;
  ELSIF requested_role = 'LECTURER' AND identity_updates <> '{}'::jsonb THEN
    UPDATE public.lecturer_profiles
    SET lecturer_id = COALESCE(identity_updates ->> 'lecturer_id', lecturer_id),
        faculty = COALESCE(profile_updates ->> 'faculty', faculty),
        department = COALESCE(profile_updates ->> 'department', department),
        updated_at = now()
    WHERE user_id = auth.uid();
    IF NOT FOUND THEN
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

-- Replace permissive legacy profile policies before adding the owner/admin rules.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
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

CREATE POLICY profiles_read_self_or_verifiers ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.has_admin_permission('verification.review')
    OR public.has_admin_permission('users.read')
  );
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND account_status = 'ACTIVE')
  WITH CHECK (id = auth.uid() AND account_status = 'ACTIVE');

REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (
  full_name, avatar_url, bio, headline, university, faculty, major,
  enrollment_year, expected_graduation_year, graduation_year,
  current_company, current_position, department, is_mentor_available,
  mentor_expertise, skills, linkedin_url, github_url, portfolio_url, updated_at
) ON public.profiles TO authenticated;
REVOKE UPDATE (role, email, student_id, lecturer_id, account_status) ON public.profiles FROM authenticated;

CREATE POLICY user_roles_read_self_or_authorized_admins ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_admin_permission('verification.review')
    OR public.has_admin_permission('users.read')
  );
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;

CREATE POLICY student_profiles_read_owner_or_verifier ON public.student_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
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

CREATE POLICY alumni_profiles_read_owner_or_verifier ON public.alumni_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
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

CREATE POLICY lecturer_profiles_read_owner_or_verifier ON public.lecturer_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('verification.review'));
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

CREATE POLICY admin_permissions_read_self_or_super_admin ON public.admin_permissions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_admin_permission('admin.manage'));
REVOKE INSERT, UPDATE, DELETE ON public.admin_permissions FROM anon, authenticated;
GRANT SELECT ON public.admin_permissions TO authenticated;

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

CREATE POLICY account_status_audit_read_owner_or_user_manager ON public.account_status_audit_logs
  FOR SELECT TO authenticated
  USING (
    target_user_id = auth.uid()
    OR public.has_admin_permission('users.manage')
  );
REVOKE INSERT, UPDATE, DELETE ON public.account_status_audit_logs FROM anon, authenticated;
GRANT SELECT ON public.account_status_audit_logs TO authenticated;

CREATE POLICY lecturer_invitations_read_admin_manager ON public.lecturer_invitations
  FOR SELECT TO authenticated
  USING (public.has_admin_permission('admin.manage'));
REVOKE INSERT, UPDATE, DELETE ON public.lecturer_invitations FROM anon, authenticated;
GRANT SELECT ON public.lecturer_invitations TO authenticated;

CREATE POLICY user_settings_read_owner ON public.user_settings
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY user_settings_insert_owner ON public.user_settings
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY user_settings_update_owner ON public.user_settings
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
CREATE POLICY user_settings_delete_owner ON public.user_settings
  FOR DELETE TO authenticated USING (user_id = auth.uid());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated;

CREATE POLICY faculties_read_authenticated ON public.faculties
  FOR SELECT TO authenticated USING (true);
CREATE POLICY departments_read_authenticated ON public.departments
  FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.faculties, public.departments FROM anon, authenticated;
GRANT SELECT ON public.faculties, public.departments TO authenticated;
CREATE POLICY universities_read_public ON public.universities
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY companies_read_public ON public.companies
  FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.universities, public.companies TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.universities, public.companies FROM anon, authenticated;

CREATE POLICY connections_read_participant ON public.connections
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR connected_user_id = auth.uid());
CREATE POLICY connections_insert_accepted_request ON public.connections
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND connected_user_id <> auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.connection_requests cr
      WHERE cr.sender_id = auth.uid()
        AND cr.receiver_id = connected_user_id
        AND cr.status = 'ACCEPTED'
    )
  );
CREATE POLICY connections_delete_owner ON public.connections
  FOR DELETE TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON public.connections FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.connections TO authenticated;

CREATE POLICY connection_requests_read_participant ON public.connection_requests
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR receiver_id = auth.uid());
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
CREATE POLICY connection_requests_update_receiver ON public.connection_requests
  FOR UPDATE TO authenticated
  USING (receiver_id = auth.uid())
  WITH CHECK (receiver_id = auth.uid());
REVOKE ALL ON public.connection_requests FROM anon, authenticated;
GRANT SELECT, INSERT ON public.connection_requests TO authenticated;
GRANT UPDATE (status, updated_at) ON public.connection_requests TO authenticated;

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
CREATE POLICY job_applications_insert_applicant ON public.job_applications
  FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND (public.has_active_role('STUDENT') OR public.has_active_role('ALUMNI'))
  );
CREATE POLICY job_applications_update_applicant ON public.job_applications
  FOR UPDATE TO authenticated
  USING (applicant_id = auth.uid())
  WITH CHECK (applicant_id = auth.uid());
REVOKE ALL ON public.job_applications FROM anon, authenticated;
GRANT SELECT, INSERT ON public.job_applications TO authenticated;
GRANT UPDATE (status, resume_url, cover_note) ON public.job_applications TO authenticated;

CREATE POLICY saved_jobs_owner ON public.saved_jobs
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY saved_events_owner ON public.saved_events
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
REVOKE ALL ON public.saved_jobs, public.saved_events FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.saved_jobs, public.saved_events TO authenticated;

CREATE POLICY reports_read_reporter_or_moderator ON public.reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid() OR public.has_admin_permission('content.moderate'));
CREATE POLICY reports_insert_reporter ON public.reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY reports_update_moderator ON public.reports
  FOR UPDATE TO authenticated
  USING (public.has_admin_permission('content.moderate'))
  WITH CHECK (public.has_admin_permission('content.moderate'));
REVOKE ALL ON public.reports FROM anon, authenticated;
GRANT SELECT, INSERT ON public.reports TO authenticated;
GRANT UPDATE (status) ON public.reports TO authenticated;

DROP POLICY IF EXISTS "Authorized users can insert events" ON public.events;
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

CREATE POLICY event_registrations_read_owner ON public.event_registrations
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY event_registrations_insert_owner ON public.event_registrations
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.has_active_role('STUDENT'));
CREATE POLICY event_registrations_update_owner ON public.event_registrations
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
CREATE POLICY event_registrations_delete_owner ON public.event_registrations
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY mentorship_requests_read_participant ON public.mentorship_requests
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR mentor_id = auth.uid());
CREATE POLICY mentorship_requests_insert_student ON public.mentorship_requests
  FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid() AND public.has_active_role('STUDENT'));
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

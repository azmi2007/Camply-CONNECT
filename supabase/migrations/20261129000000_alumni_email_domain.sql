-- Alumni accounts use @alumni.com. Auth emails and identities move with the profile email so password sign-in keeps working.

BEGIN;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_email_role_domain_check;

UPDATE public.profiles
SET email = split_part(email, '@', 1) || '@alumni.com',
    updated_at = NOW()
WHERE role = 'ALUMNI'
  AND email ~* '@student\.com$';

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

UPDATE auth.users AS u
SET email = p.email,
    updated_at = NOW()
FROM public.profiles AS p
WHERE p.auth_user_id = u.id
  AND p.role = 'ALUMNI'
  AND u.email ~* '@student\.com$';

-- Supabase resolves email/password sign-in through the email identity's provider_id, so identities must follow the same address.
UPDATE auth.identities AS i
SET identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(p.email), true),
    provider_id = p.email,
    updated_at = NOW()
FROM public.profiles AS p
WHERE i.user_id = p.auth_user_id
  AND p.role = 'ALUMNI'
  AND i.provider = 'email'
  AND i.provider_id ~* '@student\.com$';

COMMIT;

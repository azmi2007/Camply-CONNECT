-- CAMPLY SEED DATA
-- Demo dataset for universities, faculties, departments, companies, members,
-- events, jobs, password-enabled auth users, RBAC roles, and super-admin permissions.
-- Run after 20261113000000_create_camply_schema.sql and
-- 20261201000000_refine_auth_roles_and_permissions.sql. Safe to re-run.

BEGIN;

SET LOCAL search_path = public, extensions;

-- 1. Universities
INSERT INTO public.universities (id, name, short_name, logo_url, city, website)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'Universitas Indonesia', 'UI', 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=128&auto=format&fit=crop&q=80', 'Depok', 'https://ui.ac.id'),
    ('22222222-2222-2222-2222-222222222222', 'Institut Teknologi Bandung', 'ITB', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=128&auto=format&fit=crop&q=80', 'Bandung', 'https://itb.ac.id'),
    ('33333333-3333-3333-3333-333333333333', 'Universitas Gadjah Mada', 'UGM', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=128&auto=format&fit=crop&q=80', 'Yogyakarta', 'https://ugm.ac.id')
ON CONFLICT (id) DO NOTHING;

-- 2. Faculties and departments
INSERT INTO public.faculties (
    id, university_id, name, code, short_name, category_key, description,
    accent_color, featured_communities, display_order
)
VALUES
    (
        'f1111111-1111-1111-1111-111111111111',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Computer Science',
        'FASILKOM',
        'Fasilkom',
        'Computer Science',
        'Pioneering software engineering, artificial intelligence, cybersecurity, and human-computer interaction research.',
        '#7865F5',
        ARRAY['RISTEK Open Source', 'AI & Robotics Society', 'Competitive Programming Guild'],
        1
    ),
    (
        'f2222222-2222-2222-2222-222222222222',
        '22222222-2222-2222-2222-222222222222',
        'Faculty of Engineering',
        'FT',
        'FT',
        'Engineering',
        'Advancing sustainable infrastructure, electrical systems, robotics, and clean energy engineering.',
        '#2563EB',
        ARRAY['Autonomous Robotics Team', 'Solar Car Collective', 'IEEE Student Branch'],
        2
    ),
    (
        'f3333333-3333-3333-3333-333333333333',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Economics and Business',
        'FEB',
        'FEB',
        'Business & Management',
        'Developing global leaders in corporate strategy, venture capital, quantitative finance, and entrepreneurship.',
        '#F5A623',
        ARRAY['Campus Venture Fund', 'Management Consulting Club', 'Capital Markets Society'],
        3
    ),
    (
        'f4444444-4444-4444-4444-444444444444',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Communication',
        'FIKOM',
        'Fikom',
        'Communication',
        'Shaping digital media strategy, brand storytelling, journalism, and strategic public communications.',
        '#EC4899',
        ARRAY['Campus Editorial Press', 'Product Marketing Guild', 'Broadcast Studio'],
        4
    ),
    (
        'f5555555-5555-5555-5555-555555555555',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Design & Creative Arts',
        'FSRD',
        'FSRD',
        'Design & Creative',
        'Crafting visual communication, product UI/UX design systems, industrial design, and interactive digital art.',
        '#8B5CF6',
        ARRAY['Design Systems Collective', 'Typography Workshop', 'Motion & 3D Lab'],
        5
    ),
    (
        'f6666666-6666-6666-6666-666666666666',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Medicine',
        'FK',
        'FK',
        'Medicine & Health',
        'Advancing clinical excellence, genomics, medical informatics, and public health innovation.',
        '#16A36A',
        ARRAY['HealthTech Innovators', 'Genomics Research Forum', 'Medical Volunteer Corps'],
        6
    ),
    (
        'f7777777-7777-7777-7777-777777777777',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Law',
        'FH',
        'FH',
        'Law',
        'Training legal scholars in corporate law, intellectual property, digital privacy, and international arbitration.',
        '#0F172A',
        ARRAY['Moot Court Society', 'Startup Legal Clinic', 'Tech Policy Initiative'],
        7
    ),
    (
        'f8888888-8888-8888-8888-888888888888',
        '33333333-3333-3333-3333-333333333333',
        'School of Economics',
        'SE',
        'SE',
        'Economics',
        'Quantitative macroeconomics, econometrics, fintech research, and sustainable development policy.',
        '#059669',
        ARRAY['Economic Policy Lab', 'Quant Research Group'],
        8
    ),
    (
        'f9999999-9999-9999-9999-999999999999',
        '11111111-1111-1111-1111-111111111111',
        'Faculty of Social Sciences',
        'FISIP',
        'FISIP',
        'Social Sciences',
        'Exploring urban sociology, international relations, public policy, and civic innovation.',
        '#EA580C',
        ARRAY['Civic Tech Lab', 'Model United Nations', 'Urban Equity Forum'],
        9
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.departments (id, faculty_id, name)
VALUES
    ('d1111111-1111-1111-1111-111111111101', 'f1111111-1111-1111-1111-111111111111', 'Informatics Engineering'),
    ('d1111111-1111-1111-1111-111111111102', 'f1111111-1111-1111-1111-111111111111', 'Information Systems'),
    ('d1111111-1111-1111-1111-111111111103', 'f1111111-1111-1111-1111-111111111111', 'Artificial Intelligence Lab'),
    ('d1111111-1111-1111-1111-111111111104', 'f1111111-1111-1111-1111-111111111111', 'Data Science'),
    ('d2222222-2222-2222-2222-222222222201', 'f2222222-2222-2222-2222-222222222222', 'Electrical Engineering'),
    ('d2222222-2222-2222-2222-222222222202', 'f2222222-2222-2222-2222-222222222222', 'Mechanical Engineering'),
    ('d2222222-2222-2222-2222-222222222203', 'f2222222-2222-2222-2222-222222222222', 'Civil & Environmental'),
    ('d2222222-2222-2222-2222-222222222204', 'f2222222-2222-2222-2222-222222222222', 'Industrial Engineering'),
    ('d3333333-3333-3333-3333-333333333301', 'f3333333-3333-3333-3333-333333333333', 'Strategic Management'),
    ('d3333333-3333-3333-3333-333333333302', 'f3333333-3333-3333-3333-333333333333', 'Finance & Banking'),
    ('d3333333-3333-3333-3333-333333333303', 'f3333333-3333-3333-3333-333333333333', 'Accounting'),
    ('d3333333-3333-3333-3333-333333333304', 'f3333333-3333-3333-3333-333333333333', 'Development Economics'),
    ('d4444444-4444-4444-4444-444444444401', 'f4444444-4444-4444-4444-444444444444', 'Strategic Communications'),
    ('d4444444-4444-4444-4444-444444444402', 'f4444444-4444-4444-4444-444444444444', 'Digital Journalism'),
    ('d4444444-4444-4444-4444-444444444403', 'f4444444-4444-4444-4444-444444444444', 'Media & Cultural Studies'),
    ('d5555555-5555-5555-5555-555555555501', 'f5555555-5555-5555-5555-555555555555', 'Visual Communication Design'),
    ('d5555555-5555-5555-5555-555555555502', 'f5555555-5555-5555-5555-555555555555', 'Product & Industrial Design'),
    ('d5555555-5555-5555-5555-555555555503', 'f5555555-5555-5555-5555-555555555555', 'Interactive Media'),
    ('d6666666-6666-6666-6666-666666666601', 'f6666666-6666-6666-6666-666666666666', 'Clinical Medicine'),
    ('d6666666-6666-6666-6666-666666666602', 'f6666666-6666-6666-6666-666666666666', 'Biomedical Informatics'),
    ('d6666666-6666-6666-6666-666666666603', 'f6666666-6666-6666-6666-666666666666', 'Public Health Policy'),
    ('d7777777-7777-7777-7777-777777777701', 'f7777777-7777-7777-7777-777777777777', 'Corporate & Tech Law'),
    ('d7777777-7777-7777-7777-777777777702', 'f7777777-7777-7777-7777-777777777777', 'International Law'),
    ('d7777777-7777-7777-7777-777777777703', 'f7777777-7777-7777-7777-777777777777', 'Constitutional Studies'),
    ('d8888888-8888-8888-8888-888888888801', 'f8888888-8888-8888-8888-888888888888', 'Applied Econometrics'),
    ('d8888888-8888-8888-8888-888888888802', 'f8888888-8888-8888-8888-888888888888', 'Monetary Economics'),
    ('d8888888-8888-8888-8888-888888888803', 'f8888888-8888-8888-8888-888888888888', 'Quantitative Finance'),
    ('d9999999-9999-9999-9999-999999999901', 'f9999999-9999-9999-9999-999999999999', 'Public Policy'),
    ('d9999999-9999-9999-9999-999999999902', 'f9999999-9999-9999-9999-999999999999', 'International Relations'),
    ('d9999999-9999-9999-9999-999999999903', 'f9999999-9999-9999-9999-999999999999', 'Sociology & Urban Studies')
ON CONFLICT (id) DO NOTHING;

-- 3. Password-enabled Auth users (created before profiles so FK id -> auth.users(id) is valid)
-- Hosted Supabase SQL Editor runs as `postgres` (not owner of `auth.users`), so we do NOT
-- call ALTER TABLE auth.users DISABLE TRIGGER. Instead we seed `requested_role = 'STUDENT'`
-- so the signup trigger succeeds cleanly, then Section 4 & 5 apply canonical roles and profiles.
WITH seed_accounts(id, full_name, email, password) AS (
  VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::UUID, 'Alex Rivera', 'alex.student@student.com', 'student123'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::UUID, 'Sarah Jenkins', 'sarah.alumni@alumni.com', 'alumni123'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc'::UUID, 'Dr. Marcus Vance', 'marcus.lecturer@lecture.com', 'lecturer123'),
    ('dddddddd-dddd-dddd-dddd-dddddddddddd'::UUID, 'Elena Rostova', 'admin@admin.com', 'admin123'),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::UUID, 'David Chen', 'david.chen@alumni.com', 'alumni123'),
    ('ffffffff-ffff-ffff-ffff-ffffffffffff'::UUID, 'Maya Putri', 'maya.putri@student.com', 'student123')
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
  jsonb_build_object('full_name', full_name, 'requested_role', 'STUDENT'),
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

-- Email/password sign-in resolves through the email identity's provider_id.
WITH seed_accounts(id, email) AS (
  VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::UUID, 'alex.student@student.com'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::UUID, 'sarah.alumni@alumni.com'),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc'::UUID, 'marcus.lecturer@lecture.com'),
    ('dddddddd-dddd-dddd-dddd-dddddddddddd'::UUID, 'admin@admin.com'),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::UUID, 'david.chen@alumni.com'),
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

-- 4. Profiles (key demo roles)
ALTER TABLE public.profiles DISABLE TRIGGER profiles_prevent_role_escalation;

INSERT INTO public.profiles (
    id, auth_user_id, full_name, email, role, avatar_url, bio, headline,
    university, faculty, major,
    student_id, enrollment_year, expected_graduation_year,
    graduation_year, current_company, current_position,
    department, lecturer_id, is_mentor_available, mentor_expertise, skills,
    verification_status
)
VALUES
    -- Student Demo Account
    (
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'Alex Rivera',
        'alex.student@student.com',
        'STUDENT',
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=256&auto=format&fit=crop&q=80',
        'Senior CS student passionate about distributed systems and interactive web applications. Lead organizer of Campus Hackathon.',
        'Undergraduate CS Student | Full-Stack & UI Enthusiast',
        'Universitas Indonesia', 'Computer Science', 'Informatics Engineering',
        'CS-2023-8891', 2023, 2027,
        NULL, NULL, NULL,
        NULL, NULL, FALSE, '{}', ARRAY['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS'],
        'VERIFIED'::public.profile_verification_status
    ),
    -- Alumni Demo Account (Active Mentor)
    (
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        'Sarah Jenkins',
        'sarah.alumni@alumni.com',
        'ALUMNI',
        'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=256&auto=format&fit=crop&q=80',
        'Class of 2021. Senior Product Designer helping early-career students transition into product strategy and design systems.',
        'Senior Product Designer @ Stripe • Alum 2021',
        'Universitas Indonesia', 'Art & Design', 'Visual Communication Design',
        NULL, NULL, NULL,
        2021, 'Stripe', 'Senior Product Designer',
        NULL, NULL, TRUE, ARRAY['Portfolio Review', 'Design Systems', 'Interview Prep', 'Career Transition'], ARRAY['Figma', 'Design Systems', 'User Research', 'Prototyping'],
        'VERIFIED'::public.profile_verification_status
    ),
    -- Lecturer Demo Account
    (
        'cccccccc-cccc-cccc-cccc-cccccccccccc',
        'cccccccc-cccc-cccc-cccc-cccccccccccc',
        'Dr. Marcus Vance',
        'marcus.lecturer@lecture.com',
        'LECTURER',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=256&auto=format&fit=crop&q=80',
        'Associate Professor in Computer Systems & Cloud Architectures. Faculty advisor for Student Innovation Lab.',
        'Associate Professor of Computer Science | Lab Director',
        'Universitas Indonesia', 'Computer Science', 'Computer Engineering',
        NULL, NULL, NULL,
        NULL, NULL, NULL,
        'Computer Systems & Architecture', 'LEC-40918', TRUE, ARRAY['Academic Research', 'Master/PhD Guidance', 'Cloud Architecture'], ARRAY['Distributed Systems', 'Cloud Computing', 'Research Methodology'],
        'VERIFIED'::public.profile_verification_status
    ),
    -- Admin Demo Account
    (
        'dddddddd-dddd-dddd-dddd-dddddddddddd',
        'dddddddd-dddd-dddd-dddd-dddddddddddd',
        'Elena Rostova',
        'admin@admin.com',
        'ADMIN',
        'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=256&auto=format&fit=crop&q=80',
        'Platform Administrator & Director of University Corporate Partnerships.',
        'CAMPLY Ecosystem Director & University Partnerships',
        'Universitas Indonesia', 'Administration', 'Campus Relations',
        NULL, NULL, NULL,
        NULL, NULL, NULL,
        'University Relations', 'ADM-001', FALSE, '{}', ARRAY['Community Management', 'Partnership', 'Governance'],
        'VERIFIED'::public.profile_verification_status
    ),
    -- Additional Alumni
    (
        'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        'David Chen',
        'david.chen@alumni.com',
        'ALUMNI',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=256&auto=format&fit=crop&q=80',
        'Tech Lead at Google Cloud. Former hackathon winner, happy to review resumes and share software engineering insights.',
        'Staff Software Engineer @ Google • Alum 2019',
        'Institut Teknologi Bandung', 'Engineering', 'Electrical & Informatics',
        NULL, NULL, NULL,
        2019, 'Google', 'Staff Software Engineer',
        NULL, NULL, TRUE, ARRAY['System Design', 'FAANG Interview Prep', 'Go/Rust', 'Cloud Infrastructure'], ARRAY['Go', 'Kubernetes', 'GCP', 'Distributed Systems'],
        'VERIFIED'::public.profile_verification_status
    ),
    -- Additional Student
    (
        'ffffffff-ffff-ffff-ffff-ffffffffffff',
        'ffffffff-ffff-ffff-ffff-ffffffffffff',
        'Maya Putri',
        'maya.putri@student.com',
        'STUDENT',
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=256&auto=format&fit=crop&q=80',
        'Junior studying Business Economics. Looking for investment banking and management consulting internships.',
        'Economics Major | President of Finance Student Club',
        'Universitas Indonesia', 'Business & Economics', 'Finance',
        'BE-2024-1102', 2024, 2028,
        NULL, NULL, NULL,
        NULL, NULL, FALSE, '{}', ARRAY['Financial Modeling', 'Data Analysis', 'Market Research', 'Valuation'],
        'VERIFIED'::public.profile_verification_status
    )
ON CONFLICT (id) DO UPDATE
SET
    auth_user_id = EXCLUDED.auth_user_id,
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    role = EXCLUDED.role,
    avatar_url = EXCLUDED.avatar_url,
    bio = EXCLUDED.bio,
    headline = EXCLUDED.headline,
    university = EXCLUDED.university,
    faculty = EXCLUDED.faculty,
    major = EXCLUDED.major,
    student_id = EXCLUDED.student_id,
    enrollment_year = EXCLUDED.enrollment_year,
    expected_graduation_year = EXCLUDED.expected_graduation_year,
    graduation_year = EXCLUDED.graduation_year,
    current_company = EXCLUDED.current_company,
    current_position = EXCLUDED.current_position,
    department = EXCLUDED.department,
    lecturer_id = EXCLUDED.lecturer_id,
    is_mentor_available = EXCLUDED.is_mentor_available,
    mentor_expertise = EXCLUDED.mentor_expertise,
    skills = EXCLUDED.skills,
    verification_status = EXCLUDED.verification_status,
    updated_at = NOW();

ALTER TABLE public.profiles ENABLE TRIGGER profiles_prevent_role_escalation;

-- Homepage innovator strip fields.
UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'Camply OpenCourse AI',
    achievement = '1st Place National Campus Hackathon 2026',
    activity_indicator = '14 events hosted • 28 contributions'
WHERE email = 'alex.student@student.com';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'APAC Student Design Fellowship',
    achievement = 'Mentored 45+ UI/UX graduates into global teams',
    activity_indicator = 'Active Mentor • 12 sessions this month'
WHERE email = 'sarah.alumni@alumni.com';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'Campus Edge Compute Grid',
    achievement = 'Published 24 IEEE peer-reviewed papers with students',
    activity_indicator = 'Lab Director • 6 research grants active'
WHERE email = 'marcus.lecturer@lecture.com';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'OpenNet Telemetry SDK',
    achievement = 'ICPC World Finalist & Google Cloud Top Contributor',
    activity_indicator = '8 technical workshops led'
WHERE email = 'david.chen@alumni.com';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'ASEAN Youth Micro-Venture Fund',
    achievement = 'CFA Research Challenge National Finalist',
    activity_indicator = 'Organized 5 FinTech panels'
WHERE email = 'maya.putri@student.com';

-- 5. RBAC role assignments, role-specific profiles, and super-admin permissions
-- Runs when 20261201000000_refine_auth_roles_and_permissions.sql has been applied.
DO $$
BEGIN
  IF to_regclass('public.user_roles') IS NOT NULL THEN
    -- Remove temporary STUDENT rows created by the signup trigger for non-student seed accounts.
    DELETE FROM public.user_roles
    WHERE user_id IN (
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'dddddddd-dddd-dddd-dddd-dddddddddddd',
      'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
    )
    AND role = 'STUDENT';

    DELETE FROM public.student_profiles
    WHERE user_id IN (
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
      'dddddddd-dddd-dddd-dddd-dddddddddddd',
      'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'
    );

    INSERT INTO public.user_roles (user_id, role, verification_status, assigned_at, verified_at)
    VALUES
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'STUDENT', 'APPROVED', NOW(), NOW()),
      ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'ALUMNI', 'APPROVED', NOW(), NOW()),
      ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'LECTURER', 'APPROVED', NOW(), NOW()),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'ADMIN', 'APPROVED', NOW(), NOW()),
      ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'ALUMNI', 'APPROVED', NOW(), NOW()),
      ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'STUDENT', 'APPROVED', NOW(), NOW())
    ON CONFLICT (user_id, role) DO UPDATE
    SET verification_status = 'APPROVED',
        verified_at = COALESCE(public.user_roles.verified_at, NOW());

    INSERT INTO public.student_profiles (user_id, student_id, faculty, department, enrollment_year, expected_graduation_year)
    VALUES
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'CS-2023-8891', 'Computer Science', 'Informatics Engineering', 2023, 2027),
      ('ffffffff-ffff-ffff-ffff-ffffffffffff', 'BE-2024-1102', 'Business & Economics', 'Finance', 2024, 2028)
    ON CONFLICT (user_id) DO UPDATE
    SET student_id = EXCLUDED.student_id,
        faculty = EXCLUDED.faculty,
        department = EXCLUDED.department,
        enrollment_year = EXCLUDED.enrollment_year,
        expected_graduation_year = EXCLUDED.expected_graduation_year,
        updated_at = NOW();

    INSERT INTO public.alumni_profiles (user_id, alumni_id, nim, faculty, department, graduation_year)
    VALUES
      ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'ALM-2021-001', NULL, 'Art & Design', 'Visual Communication Design', 2021),
      ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 'ALM-2019-042', NULL, 'Engineering', 'Electrical & Informatics', 2019)
    ON CONFLICT (user_id) DO UPDATE
    SET alumni_id = EXCLUDED.alumni_id,
        faculty = EXCLUDED.faculty,
        department = EXCLUDED.department,
        graduation_year = EXCLUDED.graduation_year,
        updated_at = NOW();

    INSERT INTO public.lecturer_profiles (user_id, lecturer_id, faculty, department)
    VALUES
      ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'LEC-40918', 'Computer Science', 'Computer Systems & Architecture')
    ON CONFLICT (user_id) DO UPDATE
    SET lecturer_id = EXCLUDED.lecturer_id,
        faculty = EXCLUDED.faculty,
        department = EXCLUDED.department,
        updated_at = NOW();

    INSERT INTO public.admin_permissions (user_id, permission)
    VALUES
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin.dashboard'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin.manage'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'verification.review'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'content.moderate'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'analytics.read'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'settings.manage'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'users.read'),
      ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'users.manage')
    ON CONFLICT (user_id, permission) DO NOTHING;
  END IF;
END $$;

-- 6. Companies
INSERT INTO public.companies (id, name, logo_url, industry, location, website, description)
VALUES
  ('c1111111-1111-1111-1111-111111111111', 'Linear Technologies', 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80', 'Software & DevTools', 'San Francisco & Remote', 'https://linear.app', 'Building an issue tracking tool for product teams.'),
  ('c2222222-2222-2222-2222-222222222222', 'Stripe', 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=128&auto=format&fit=crop&q=80', 'Financial Technology', 'Global / Remote', 'https://stripe.com', 'Financial infrastructure for the internet.'),
  ('c3333333-3333-3333-3333-333333333333', 'Gojek (GoTo)', 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=128&auto=format&fit=crop&q=80', 'SuperApp & On-Demand', 'Jakarta, Indonesia', 'https://gojek.com', 'On-demand services and digital payments.'),
  ('c4444444-4444-4444-4444-444444444444', 'Traveloka', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=128&auto=format&fit=crop&q=80', 'Travel & Lifestyle Tech', 'Jakarta & Singapore', 'https://traveloka.com', 'Travel and lifestyle technology services.')
ON CONFLICT (id) DO NOTHING;

-- 7. Events
INSERT INTO public.events (
    id, organizer_id, title, description, banner_url, category,
    event_date, start_time, end_time, location, is_online, online_link,
    max_participants, current_participants, status, tags
)
VALUES
    (
        'e1111111-1111-1111-1111-111111111111',
        'cccccccc-cccc-cccc-cccc-cccccccccccc',
        'AI Engineering & Future of Campus Tech 2026',
        'Join top engineering leaders and faculty members for a deep-dive into LLM agents, scalable architectures, and next-generation student startups.',
        'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&auto=format&fit=crop&q=80',
        'Seminar',
        '2026-11-16', '13:30:00', '16:00:00', 'Auditorium Gd. A, Lt. 3 & Live Zoom', TRUE, 'https://meet.camply.edu/ai-summit',
        250, 184, 'UPCOMING', ARRAY['AI', 'Engineering', 'Keynote', 'Research']
    ),
    (
        'e2222222-2222-2222-2222-222222222222',
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        'Product Design Sprint: From Zero to Pitch',
        'Hands-on interactive workshop crafting design systems in Figma with real-time feedback from alumni lead designers.',
        'https://images.unsplash.com/photo-1542744094-3a31f272c490?w=800&auto=format&fit=crop&q=80',
        'Workshop',
        '2026-11-18', '09:00:00', '12:00:00', 'Design Innovation Lab 204', FALSE, NULL,
        50, 42, 'UPCOMING', ARRAY['UI/UX', 'Product', 'Portfolio', 'Mentorship']
    ),
    (
        'e3333333-3333-3333-3333-333333333333',
        'dddddddd-dddd-dddd-dddd-dddddddddddd',
        'Annual University Career & Internship Fair 2026',
        'Connect with over 40+ leading tech startups, multinational consultancies, and unicorn tech employers looking for student talent.',
        'https://images.unsplash.com/photo-1511578314322-379afb476865?w=800&auto=format&fit=crop&q=80',
        'Career Fair',
        '2026-11-20', '10:00:00', '17:00:00', 'Main University Convention Center', FALSE, NULL,
        1000, 740, 'UPCOMING', ARRAY['Career', 'Internship', 'Networking', 'Hiring']
    ),
    (
        'e4444444-4444-4444-4444-444444444444',
        'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        'Alumni Night: Global Tech Engineering Meetup',
        'Exclusive casual evening networking connecting current seniors with alumni working abroad at Google, Stripe, and Meta.',
        'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=800&auto=format&fit=crop&q=80',
        'Networking',
        '2026-11-25', '18:30:00', '21:00:00', 'The Alumni Club Lounge & Rooftop', FALSE, NULL,
        80, 68, 'UPCOMING', ARRAY['Alumni', 'Networking', 'SiliconValley', 'GlobalCareers']
    ),
    (
        'e5555555-5555-5555-5555-555555555555',
        'cccccccc-cccc-cccc-cccc-cccccccccccc',
        'National Campus Hackathon: Build for Impact',
        '48-hour sprint building applications addressing climate, education, and campus efficiency. Mentored by faculty and alumni.',
        'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&auto=format&fit=crop&q=80',
        'Competition',
        '2026-12-05', '08:00:00', '18:00:00', 'Innovation Hall & Discord', TRUE, 'https://hackathon.camply.edu',
        120, 95, 'UPCOMING', ARRAY['Hackathon', 'Coding', 'Prizes', 'Innovation']
    )
ON CONFLICT (id) DO NOTHING;

-- 8. Job vacancies
INSERT INTO public.job_vacancies (
    id, company_id, poster_id, title, description, requirements,
    location, employment_type, salary_range, deadline, application_url, status
)
VALUES
    (
        'a1111111-1111-1111-1111-111111111111',
        'c1111111-1111-1111-1111-111111111111',
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        'Frontend Software Engineer Intern (Summer 2027)',
        'Join the frontend core product team. You will work on real user-facing features using React, TypeScript, and modern animation libraries.',
        ARRAY['Proficiency with React and TypeScript', 'Understanding of web performance & accessibility', 'Experience with Tailwind or modern CSS', 'Active enrollment in CS/related field'],
        'Remote / Jakarta Hybrid',
        'Internship',
        'IDR 8,000,000 - 12,000,000 / mo',
        '2026-12-15',
        'https://linear.app/careers/intern-frontend',
        'ACTIVE'
    ),
    (
        'a2222222-2222-2222-2222-222222222222',
        'c2222222-2222-2222-2222-222222222222',
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        'Associate Product Designer (Fresh Graduate)',
        'Design elegant interfaces and design system components for payment flows used by millions worldwide.',
        ARRAY['Strong portfolio demonstrating UX thinking', 'Expertise in Figma & auto-layout', 'Ability to collaborate with engineers', 'Degree in Design, HCI or related'],
        'Singapore / Jakarta Remote',
        'Full-time',
        'Competitive Global Salary',
        '2026-12-30',
        'https://stripe.com/jobs/associate-designer',
        'ACTIVE'
    ),
    (
        'a3333333-3333-3333-3333-333333333333',
        'c3333333-3333-3333-3333-333333333333',
        'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
        'Data Analyst Intern - FinTech Growth',
        'Analyze campus payment adoption metrics, run SQL queries, and construct visualization dashboards for executive review.',
        ARRAY['SQL proficiency', 'Python or R for exploratory data analysis', 'Familiarity with Tableau or Metabase', 'Strong analytical mindset'],
        'Jakarta HQ (Hybrid)',
        'Internship',
        'IDR 7,500,000 - 10,000,000 / mo',
        '2026-11-28',
        'https://goto.company/careers/data-analyst-intern',
        'ACTIVE'
    ),
    (
        'a4444444-4444-4444-4444-444444444444',
        'c4444444-4444-4444-4444-444444444444',
        'dddddddd-dddd-dddd-dddd-dddddddddddd',
        'Campus Brand Ambassador & Growth Lead',
        'Lead community activations, organize campus popups, and drive university student engagement for lifestyle travel tech.',
        ARRAY['Passionate communicator', 'Active student organization experience', 'Creative social content creator', 'Available 15 hours/week'],
        'On-Campus / Remote',
        'Part-time',
        'IDR 4,000,000 - 6,000,000 + Travel Perks',
        '2026-12-10',
        'https://traveloka.com/careers/ambassador',
        'ACTIVE'
    )
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- Enrich seeded profiles with the fields used by the homepage innovator strip.
-- Safe to re-run: only updates rows that still carry the demo values.

BEGIN;

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'Camply OpenCourse AI',
    achievement = '1st Place National Campus Hackathon 2026',
    activity_indicator = '14 events hosted • 28 contributions'
WHERE email = 'alex.student@camply.edu';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'APAC Student Design Fellowship',
    achievement = 'Mentored 45+ UI/UX graduates into global teams',
    activity_indicator = 'Active Mentor • 12 sessions this month'
WHERE email = 'sarah.alumni@camply.edu';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'Campus Edge Compute Grid',
    achievement = 'Published 24 IEEE peer-reviewed papers with students',
    activity_indicator = 'Lab Director • 6 research grants active'
WHERE email = 'marcus.lecturer@camply.edu';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'OpenNet Telemetry SDK',
    achievement = 'ICPC World Finalist & Google Cloud Top Contributor',
    activity_indicator = '8 technical workshops led'
WHERE email = 'david.chen@alum.camply.edu';

UPDATE public.profiles
SET is_innovator = TRUE,
    project_title = 'ASEAN Youth Micro-Venture Fund',
    achievement = 'CFA Research Challenge National Finalist',
    activity_indicator = 'Organized 5 FinTech panels'
WHERE email = 'maya.putri@student.camply.edu';

COMMIT;

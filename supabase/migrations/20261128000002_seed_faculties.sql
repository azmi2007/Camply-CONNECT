-- Reference data for the Faculties page and navbar search.
-- Counts stay out of the database because they are derived from live profiles, events, and jobs.

BEGIN;

ALTER TABLE public.faculties
    ADD COLUMN IF NOT EXISTS short_name VARCHAR(50),
    ADD COLUMN IF NOT EXISTS category_key VARCHAR(100),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS accent_color VARCHAR(20),
    ADD COLUMN IF NOT EXISTS featured_communities TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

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

COMMIT;

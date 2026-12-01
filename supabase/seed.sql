-- Lookup data only. Real profiles must be created through Supabase Auth so
-- auth.users, profiles, and user_roles stay consistent.

INSERT INTO public.universities (id, name, short_name, logo_url, city, website)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Universitas Indonesia', 'UI', 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=128&auto=format&fit=crop&q=80', 'Depok', 'https://ui.ac.id'),
  ('22222222-2222-2222-2222-222222222222', 'Institut Teknologi Bandung', 'ITB', 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=128&auto=format&fit=crop&q=80', 'Bandung', 'https://itb.ac.id'),
  ('33333333-3333-3333-3333-333333333333', 'Universitas Gadjah Mada', 'UGM', 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=128&auto=format&fit=crop&q=80', 'Yogyakarta', 'https://ugm.ac.id')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.companies (id, name, logo_url, industry, location, website, description)
VALUES
  ('c1111111-1111-1111-1111-111111111111', 'Linear Technologies', 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80', 'Software & DevTools', 'San Francisco & Remote', 'https://linear.app', 'Building an issue tracking tool for product teams.'),
  ('c2222222-2222-2222-2222-222222222222', 'Stripe', 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=128&auto=format&fit=crop&q=80', 'Financial Technology', 'Global / Remote', 'https://stripe.com', 'Financial infrastructure for the internet.'),
  ('c3333333-3333-3333-3333-333333333333', 'Gojek (GoTo)', 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=128&auto=format&fit=crop&q=80', 'SuperApp & On-Demand', 'Jakarta, Indonesia', 'https://gojek.com', 'On-demand services and digital payments.'),
  ('c4444444-4444-4444-4444-444444444444', 'Traveloka', 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=128&auto=format&fit=crop&q=80', 'Travel & Lifestyle Tech', 'Jakarta & Singapore', 'https://traveloka.com', 'Travel and lifestyle technology services.')
ON CONFLICT (id) DO NOTHING;

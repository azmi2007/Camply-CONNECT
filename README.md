# CAMPLY

> **"Your Campus. Your People. Your Future."**

**CAMPLY** is a premium university digital ecosystem designed to connect university students, distinguished alumni, faculty lecturers, and platform administrators. It unifies professional networking, campus event discovery, career opportunities, fellowships, and 1-on-1 alumni mentorship in an editorial light aesthetic inspired by modern creative platforms and high-craft SaaS products like Linear, Luma, and ADPList.

---

## 1. Key Features

- **Editorial Homepage with Interactive Calendar Sidebar**:
  - Distinctive two-column landing experience placing a rich interactive event calendar directly alongside featured campus workshops, summits, and alumni profiles.
  - Category-based indicators, month/year navigation, real-time date filtering, and quick event creation for authorized users.
- **Role-Based Authentication & Verification**:
  - One login form for every account; role access comes from database assignments, never a role selected on the login form.
  - Public registration for students and alumni; lecturer registration requires a single-use invitation and all role requests await review.
  - Administrators are provisioned privately and receive granular permissions.
  - Users with multiple approved roles can choose a workspace after signing in.
- **Role-Dedicated Dashboards**:
  - **Student Dashboard**: Upcoming registered events, recommended internships, portfolio review requests, saved opportunities.
  - **Alumni Dashboard**: Profile views, student mentorship inquiries with accept/decline flows, published job vacancies, workshop hosting.
  - **Lecturer Dashboard**: Department seminars, student attendee engagement metrics, campus announcements.
  - **Admin Dashboard**: Real-time ecosystem analytics powered by Recharts (Monthly Active Users, faculty distribution), verification queue, and user moderation.
- **Campus Community & Directory**:
  - Filter by faculty, major, graduation year, company, or skill set.
  - Instant connection request flows with celebratory micro-animations.
- **Event Management**:
  - Academic seminars, student hackathons, career fairs, webinars, and networking meetups.
  - Single source of truth synchronized between the event management page, homepage calendar sidebar, and user dashboards.
- **Career & Internship Marketplace**:
  - Filter by internship, full-time, part-time, remote, or freelance.
  - One-click application tracking and publishing modal for alumni and faculty.
- **Alumni Mentorship System**:
  - 1-on-1 portfolio review, mock interview, and career guidance booking with verified alumni.

---

## 2. Technology Stack

- **Core**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS v4, CSS Variables, Plus Jakarta Sans & Inter typography
- **Animation & Micro-interactions**: React Bits inspired components, Framer Motion, Canvas Confetti
- **Icons**: Lucide React
- **Routing**: React Router DOM (v7)
- **State Management**: Zustand with Supabase-managed authentication sessions
- **Forms**: React Hook Form, Zod
- **Data Visualization**: Recharts
- **Database & Backend**: Supabase (PostgreSQL, Row Level Security, Storage ready) with mock-first fallback store

---

## 3. Project Structure

```
camply/
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── animations/          # SplitText, SpotlightCard, Counter (React Bits inspired)
│   │   ├── calendar/            # Dedicated homepage CalendarSidebar
│   │   ├── cards/               # EventCard, AlumniCard, JobCard, MentorCard
│   │   ├── forms/               # CreateEventModal, PostJobModal, RequestMentorshipModal
│   │   ├── layout/              # Navbar, Footer, AppLayout
│   │   └── ui/                  # Button, Modal, RoleBadge
│   ├── data/
│   │   └── mockData.ts          # Rich realistic campus mock dataset
│   ├── lib/
│   │   ├── supabase/            # Client initialization with fallback detection
│   │   └── utils.ts             # Tailwind merge, date formatting, badge colors
│   ├── pages/
│   │   ├── Alumni/              # Alumni directory & company search
│   │   ├── Auth/                # Unified login, registration, recovery, verification status
│   │   ├── Admin/               # Verification review and lecturer invitations
│   │   ├── Careers/             # Job & Internship marketplace
│   │   ├── Community/           # Campus networking directory
│   │   ├── Dashboard/           # Role-based dashboards (Student, Alumni, Lecturer, Admin)
│   │   ├── Events/              # Event management & registration
│   │   └── Home/                # Editorial hero, stats, partners, category pills, calendar
│   ├── store/
│   │   ├── useAuthStore.ts      # Supabase session, role assignments, and permissions
│   │   ├── useCareerStore.ts    # Job applications & vacancy posting
│   │   ├── useCommunityStore.ts # Connections & member directory
│   │   ├── useEventStore.ts     # Single source of truth for events & calendar
│   │   └── useMentorshipStore.ts# Mentorship requests & mentor scheduling
│   ├── types/
│   │   └── index.ts             # Comprehensive TypeScript interface definitions
│   ├── App.tsx                  # Application routes & layout wrapper
│   ├── index.css                # Tailwind CSS v4 configuration & tokens
│   └── main.tsx                 # Entrypoint
├── supabase/
│   ├── migrations/              # PostgreSQL schema migrations
│   │   ├── 20261113000000_create_camply_schema.sql
│   │   └── 20261201000000_refine_auth_roles_and_permissions.sql
│   ├── functions/
│   │   └── login-with-identifier/ # Server-side institutional ID login
│   └── seed.sql                 # University and company lookup data
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. Prerequisites

- **Node.js**: `v18.0.0` or higher (Tested on Node `v24.x`)
- **npm**: `v9.0.0` or higher

---

## 5. Installation & Getting Started

1. **Clone or navigate into the repository**:
   ```bash
   cd Camply-CONNECT
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Without Supabase credentials, only the local demo sign-in accounts are available. Registration, administrator access, and persistent authentication require a configured Supabase project.

4. **Start the local development server**:
   ```bash
   npm run dev
   ```
   Open your browser at `http://localhost:5173`.

5. **Build for production**:
   ```bash
   npm run build
   ```

6. **Preview production build locally**:
   ```bash
   npm run preview
   ```

---

## 6. Sign-in & Role Access

All roles use the same `/login` page. In a backend-free local run, these demo accounts are available:

| Role | Identifier | Password | Dashboard Route |
| :--- | :--- | :--- | :--- |
| **STUDENT** | `23100001` (NIM) or `alex.student@camply.edu` | `student123` | `/dashboard/student` |
| **ALUMNI** | `alumni@camply.demo` or `ALM-2021-001` | `alumni123` | `/dashboard/alumni` |
| **LECTURER** | `0012345678` (NIDN) or `marcus.lecturer@camply.edu` | `lecturer123` | `/dashboard/lecturer` |
| **ADMIN** | No demo account; provisioned privately in Supabase | — | `/admin` |

Demo accounts are local UI fixtures only. They do not represent verified production identities. In production, the active role and permissions are loaded from `user_roles` and `admin_permissions`; route checks are backed by PostgreSQL RLS.

---

## 7. Supabase Database Setup

For a new Supabase project:

1. Create a project at [supabase.com](https://supabase.com).
2. Apply migrations in order: first `20261113000000_create_camply_schema.sql`, then `20261201000000_refine_auth_roles_and_permissions.sql`. Use the Supabase CLI (`supabase db push`) or run each file in order in the SQL Editor.
3. Optionally run `supabase/seed.sql` for university and company lookup data. It intentionally does not create fake authentication users.
4. Configure Auth email confirmation and the allowed redirect URLs for your app, including `/reset-password`.
5. In `.env.local`, configure the public client values:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
6. Deploy the institutional-ID login function and configure its server-side secrets:
   ```powershell
   supabase functions deploy login-with-identifier
   supabase secrets set CAMPLY_APP_ORIGIN="https://your-app.example"
   supabase secrets set AUTH_RATE_LIMIT_SECRET="replace-with-a-random-secret-at-least-32-bytes"
   ```
   Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Never put the service-role key or `AUTH_RATE_LIMIT_SECRET` in a `VITE_` variable or client-side code. `CAMPLY_APP_ORIGIN` must exactly match the browser origin, without a trailing slash.

### First administrator

Create the initial administrator through a trusted administrative process, not public registration:

1. Create the account from **Supabase Dashboard → Authentication → Users** and confirm the account. The auth trigger creates a pending member profile.
2. In SQL Editor, replace the UUID below with that account's Auth user ID and run this one-time bootstrap:
   ```sql
   DO $bootstrap$
   DECLARE
     administrator_id UUID := 'REPLACE-WITH-AUTH-USER-UUID';
     role_id UUID;
   BEGIN
     IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = administrator_id) THEN
       RAISE EXCEPTION 'Auth user not found';
     END IF;

     UPDATE public.profiles SET role = 'ADMIN' WHERE id = administrator_id;
     DELETE FROM public.user_roles
     WHERE user_id = administrator_id AND role <> 'ADMIN';

     INSERT INTO public.user_roles (
       user_id, role, verification_status, assigned_by, verified_by, verified_at
     )
     VALUES (administrator_id, 'ADMIN', 'APPROVED', administrator_id, administrator_id, now())
     ON CONFLICT (user_id, role) DO UPDATE
       SET verification_status = 'APPROVED',
           assigned_by = administrator_id,
           verified_by = administrator_id,
           verified_at = now(),
           rejection_reason = NULL,
           suspended_by = NULL,
           suspended_at = NULL,
           suspension_reason = NULL
     RETURNING id INTO role_id;

     INSERT INTO public.admin_permissions (user_id, permission, assigned_by)
     VALUES (administrator_id, 'admin.manage', administrator_id)
     ON CONFLICT (user_id, permission) DO NOTHING;

     INSERT INTO public.verification_audit_logs (
       user_role_id, action, new_status, performed_by, reason
     )
     VALUES (role_id, 'INITIAL_ADMIN_BOOTSTRAP', 'APPROVED', administrator_id, 'Trusted SQL bootstrap');
   END
   $bootstrap$;
   ```
   `admin.manage` is the super-administrator permission; it grants the other administrative capabilities. Provision additional administrators only through an already authorized administrator or a similarly trusted process.

Student and alumni registrations are public but remain pending until reviewed. Lecturer registration requires an invitation link created by a super administrator and the lecturer's role also remains pending review. Rejected applicants can update their institutional ID in Account Settings before resubmitting for review.

---

## 8. License

This project was developed for the CAMPLY platform under the MIT License.

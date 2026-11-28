# CAMPLY

> **"Your Campus. Your People. Your Future."**

**CAMPLY** is a premium university digital ecosystem designed to connect university students, distinguished alumni, faculty lecturers, and platform administrators. It unifies professional networking, campus event discovery, career opportunities, fellowships, and 1-on-1 alumni mentorship in an editorial light aesthetic inspired by modern creative platforms and high-craft SaaS products like Linear, Luma, and ADPList.

---

## 1. Key Features

- **Editorial Homepage with Interactive Calendar Sidebar**:
  - Distinctive two-column landing experience placing a rich interactive event calendar directly alongside featured campus workshops, summits, and alumni profiles.
  - Category-based indicators, month/year navigation, real-time date filtering, and quick event creation for authorized users.
- **Role-Based Authentication & Verification**:
  - Split-screen authentication experience with multi-step role onboarding (Student, Alumni, Lecturer).
  - Distinctive visual role badges:
    - **Student** (`Blue`)
    - **Alumni** (`Purple`)
    - **Lecturer / Faculty** (`Green`)
    - **Administrator** (`Dark`)
  - Instant 1-click demo role simulator to evaluate and switch between all 4 dashboards.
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
- **State Management**: Zustand (with persistent local storage fallback)
- **Forms**: React Hook Form, Zod
- **Data Visualization**: Recharts
- **Database & Backend**: Supabase (PostgreSQL, Row Level Security, Storage ready) with mock-first fallback store

---

## 2.1 Week 3 readiness

- Every page is registered in React Router, including protected dashboards, admin sections, a compatibility redirect for `/admin-login`, and a 404 page. Page modules are lazy-loaded.
- Zustand separates event, career, community, mentorship, and authentication state. Mock factories return independent copies, preventing a store from mutating a shared fixture.
- Shared TypeScript contracts distinguish persisted entities from onboarding and create-form payloads. Mock timestamps use ISO 8601 values and are formatted only at render time.
- The typed Supabase client activates only when its public environment variables are present; the application otherwise uses the local mock fallback.

The layout uses mobile-first Tailwind breakpoints (`sm`, `md`, and `lg`) for page grids, headers, form rows, and navigation. Horizontal filters remain scrollable on narrow screens instead of forcing the page to overflow.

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
│   │   ├── Auth/                # LoginPage, RegisterPage (multi-step), ForgotPassword
│   │   ├── Careers/             # Job & Internship marketplace
│   │   ├── Community/           # Campus networking directory
│   │   ├── Dashboard/           # Role-based dashboards (Student, Alumni, Lecturer, Admin)
│   │   ├── Events/              # Event management & registration
│   │   └── Home/                # Editorial hero, stats, partners, category pills, calendar
│   ├── store/
│   │   ├── useAuthStore.ts      # Authentication & demo role switching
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
│   ├── migrations/              # Production PostgreSQL schema migration
│   │   └── 20261113000000_create_camply_schema.sql
│   └── seed.sql                 # Comprehensive database seed data
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

### Week 3 files at a glance

| Area | Main files | Purpose |
| :--- | :--- | :--- |
| Routing | `src/App.tsx`, `src/pages/NotFoundPage.tsx` | Lazy-loaded page registration, role guards, redirects, and the 404 experience. |
| Shared contracts | `src/types/index.ts` | Domain models plus explicit `RegistrationInput`, `CreateEventInput`, and `CreateJobInput` payloads. |
| Client state | `src/store/*`, `src/data/mockState.ts` | Zustand state and clone-based mock factories. |
| Supabase bridge | `src/lib/supabase/*` | Client initialization, generated-style database contract, and profile mappers. |
| Database | `supabase/migrations/*` | Baseline schema followed by the Week 3 auth, relation, index, trigger, and RLS refinement. |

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
   *(Note: The application includes a built-in mock fallback store, so all features, dashboards, event creation, job posting, and calendar interactions work right out of the box even before entering Supabase credentials!)*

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

## 6. Demo Accounts & Role-Based Access Control

CAMPLY uses credential-based demo login on `/login` with role-based access control (`ProtectedRoute` and `PermissionGate`) and Dark/Light mode support. Use the exact username/ID and password below. These accounts are available only while Supabase credentials are not configured.

| Role | Username / ID | Password | Dashboard Route |
| :--- | :--- | :--- | :--- |
| **STUDENT** | `alex.student@student.com` | `student123` | `/dashboard/student` |
| **ALUMNI** | `sarah.alumni@alumni.com` | `alumni123` | `/dashboard/alumni` |
| **LECTURER** | `marcus.lecturer@lecture.com` | `lecturer123` | `/dashboard/lecturer` |
| **ADMIN** | `admin@admin.com` | `admin123` | `/admin` |

> **Pro Tip:** On `/login`, expand **Use a demo account** to auto-fill the Student, Alumni, or Lecturer account. Enter the Admin credentials manually; the Admin option is deliberately hidden from the public quick-fill menu.

---

## 7. Supabase Database Setup

When ready to connect to a live Supabase instance:

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Apply all migrations in filename order:
   - `supabase/migrations/20261113000000_create_camply_schema.sql`
   - `supabase/migrations/20261127000000_refine_backend_ready_schema.sql`
   - `supabase/migrations/20261128000000_add_social_tables.sql`
   - `supabase/migrations/20261128000001_seed_homepage_content.sql`
   - `supabase/migrations/20261128000002_seed_faculties.sql`
   - `supabase/migrations/20261128000003_role_email_domains_and_auth_seed.sql`
   - `supabase/migrations/20261129000000_alumni_email_domain.sql`
4. (Optional) Run `supabase/seed.sql` to populate sample campus data.
5. In your `.env.local` file, enter your credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```
6. Add `<your-site-url>/reset-password` to the allowed redirect URLs in Supabase Auth settings.

The refinement migration links `profiles` to Supabase Auth, creates a profile when a new account signs up, adds indexes and ownership-aware RLS policies, and prevents role escalation. The social migration adds `follows`, `messages`, and permission for members to add a company when posting a job. Alumni and lecturer sign-ups stay pending while their requested role awaits administrator verification; admin access cannot be self-requested.

For an existing seeded admin profile, create the matching user in Supabase Auth yourself, then link the two records with:

```sql
update public.profiles
set auth_user_id = 'paste-the-supabase-auth-user-uuid-here'
where email = 'admin@admin.com';
```

No extra schema change is required for that linking step.

Role emails are fixed by the migrations: students use `@student.com`, alumni use `@alumni.com`, lecturers use `@lecture.com`, and admins use `@admin.com`. The seeding migration creates password-enabled Auth users so the demo profiles can sign in without creating accounts manually.

| Role | Email | Password |
| :--- | :--- | :--- |
| Student | `alex.student@student.com` | `student123` |
| Alumni | `sarah.alumni@alumni.com` | `alumni123` |
| Lecturer | `marcus.lecturer@lecture.com` | `lecturer123` |
| Admin | `admin@admin.com` | `admin123` |

Passwords live in `auth.users`, never in `public.profiles`. The seed migration pauses `profiles_prevent_role_escalation` while it writes canonical seed roles. If an earlier attempt failed midway, re-enable it before rerunning:

```sql
ALTER TABLE public.profiles ENABLE TRIGGER profiles_prevent_role_escalation;
```

Rerunning the seed migration also restores the original auth trigger function if a previous attempt left it as a no-op.

After connecting a live project, regenerate `src/lib/supabase/database.types.ts` with `supabase gen types typescript` whenever the schema changes.

---

## 8. Routes and access rules

| Route group | Paths | Access |
| :--- | :--- | :--- |
| Public ecosystem | `/`, `/community`, `/faculties`, `/events`, `/events/:id`, `/calendar`, `/careers`, `/alumni`, `/alumni/:id`, `/profile/:id`, `/mentorship` | Public; actions still follow the active user role. |
| Authentication | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/admin-login`, `/unauthorized` | Public. `/admin-login` redirects to the unified login page. |
| Dashboards | `/dashboard`, `/dashboard/student`, `/dashboard/alumni`, `/dashboard/lecturer` | `/dashboard` selects the current role dashboard; individual dashboards are role-protected. |
| Administration | `/admin`, `/admin/users`, `/admin/events`, `/admin/careers`, `/admin/verification`, `/admin/moderation`, `/admin/analytics`, `/admin/settings` | `ADMIN` only. |
| Account workspace | `/settings`, `/announcements` | Authenticated members only. |
| Fallback | Any unknown path | Renders the CAMPLY 404 page. |

`ProtectedRoute` waits for the initial session check before deciding access. It redirects unauthenticated visitors to `/login` and unauthorized roles to `/unauthorized`. The original destination is retained in router state, and a successful sign-in returns there when it is safe to do so.

---

## 9. State, mock data, and API boundaries

| Store | Owns | Persistence / initial data |
| :--- | :--- | :--- |
| `useAuthStore` | Session profile, active role, sign-in, registration, profile edits | Session is restored from Supabase Auth on startup and kept in sync with auth changes; profile edits write to the database. |
| `useEventStore` | Events, search/category/date filters, registration and save actions | Reads `events`, `event_registrations`, and `saved_events`; falls back to `createMockEvents()`. |
| `useCareerStore` | Job listings, filters, saved jobs, applications, job publishing | Reads `job_vacancies`, `companies`, `saved_jobs`, and `job_applications`; falls back to `createMockJobs()`. |
| `useCommunityStore` | Member filters, faculties, connections, follows, messages, notifications | Reads `profiles`, `faculties`, `departments`, `connections`, `connection_requests`, `follows`, `messages`, and `notifications`; falls back to cloned fixtures. |
| `useMentorshipStore` | Mentorship requests and mentor decisions | Reads and writes `mentorship_requests`; falls back to `createMockMentorshipRequests()`. |

`src/features/data/DataBootstrap.tsx` loads all domain stores on startup and whenever the signed-in profile changes. `src/lib/supabase/api/` holds the queries behind each store; `src/lib/supabase/mappers.ts` converts nullable rows into UI models. When Supabase credentials are absent, the same stores keep their localStorage/cloned-fixture behavior so the prototype still works offline. UI flags such as `is_saved`, `is_registered`, and `is_applied` are derived from the corresponding Supabase tables when live.

---

## 10. Supabase integration behavior

The app remains usable without Supabase credentials. When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` contain valid values, the typed client is enabled; both `https://` hosted projects and a local `http://` Supabase stack are supported.

- Sign-in uses Supabase email/password authentication and resolves the application profile through `profiles.auth_user_id`. The email domain must match the profile role, and known auth errors are shown as plain-language messages.
- Sign-up sends profile metadata to Supabase Auth and requires a role-compatible email domain. The database trigger creates the linked profile, and email confirmation is handled before the application treats the session as authenticated.
- On page load, the active session is restored with `getSession()` and the profile is re-read from the database instead of trusting the cached local copy. `onAuthStateChange` handles later sign-in, sign-out, token refresh, and password-recovery events.
- Password reset sends a Supabase recovery link to `/reset-password`; that page updates the password only inside a valid recovery session and shows a generic confirmation on the request screen.
- Events, jobs, members, connections, follows, messages, notifications, and mentorship requests are fetched from Supabase. Every mutation writes to the database before updating local state; the mock path is used only when Supabase is not configured.
- Student registrations are created as verified students. Alumni and lecturer selections are recorded as requested roles and remain student accounts until an administrator verifies them.
- The migration enables RLS for application tables. Policies are ownership-aware for profiles, events, jobs, registrations, applications, saved items, connections, mentorship, notifications, and reports.
- `src/lib/supabase/mappers.ts` is the boundary between nullable database rows and stable UI models. Extend this layer rather than casting database rows directly in page components.

Do not place a Supabase service-role key in any `VITE_` variable. Browser code must use only the anon/publishable key.

---

## 11. Verification checklist

Run these checks before handing the project to the next integration phase:

```bash
npm run build
```

The command runs TypeScript project checking and creates the production Vite bundle. For local route smoke testing, run `npm run dev` and open a public route, a protected dashboard route, an admin route, and an unknown URL. The SPA server should return the app shell; React Router then enforces access or renders the 404 page.

For a live backend, apply all migrations, configure `.env.local`, and sign in with one of the seeded role emails to verify that `profiles.auth_user_id` is linked. Register a new account separately with a role-compatible domain and confirm that an alumni or lecturer sign-up remains pending until an administrator changes the role.

---

## 12. License

This project was developed for the CAMPLY platform under the MIT License.

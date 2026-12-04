# CAMPLY

> **"Your Campus. Your People. Your Future."**

**CAMPLY** is a university digital ecosystem connecting students, alumni, lecturers, and platform administrators. It unifies professional networking, campus event discovery, career opportunities, and 1-on-1 alumni mentorship in an editorial light/dark interface backed by Supabase PostgreSQL, Row Level Security, and multi-role RBAC.

---

## 1. Key Features

- **Editorial Homepage with Interactive Calendar Sidebar**:
  - Two-column landing layout pairing an interactive event calendar with featured campus workshops, summits, innovator spotlights, and alumni profiles.
  - Category indicators, month/year navigation, real-time date filtering, and quick event creation.
- **Unified Multi-Role Authentication & Verification**:
  - Single `/login` form supporting both institutional email and institutional IDs (NIM, alumni ID, NIDN/NIP via the `login-with-identifier` Edge Function).
  - Role access comes strictly from `public.user_roles` in the database, never from a role selector on the login form.
  - Public registration supports Students and Alumni; Lecturer registration requires a single-use, time-limited invitation link (`/register#invite=<token>`).
  - Administrators are provisioned privately and granted granular permissions (`admin.dashboard`, `admin.manage`, `verification.review`, `users.read`, `users.manage`, `content.moderate`, `analytics.read`, `settings.manage`).
  - Users with multiple approved roles can switch workspaces via `/select-role`.
- **Profile Management & Media**:
  - Profile owners can edit their profile inline with pencil controls for biography, professional experience, education, skills, featured initiative, and external links.
  - Settings supports avatar uploads (JPG/PNG/WebP/GIF up to 5 MB) backed by the public `avatars` Supabase Storage bucket.
  - Missing avatars fall back to a neutral user icon instead of a placeholder photo.
- **Consistent Role & Status UI**:
  - Role badges use one compact, title-case pill style that mirrors employment-type badges, while keeping a distinct color per role.
  - Decorative dots around headings, eyebrows, and status labels are removed; only real state markers remain, such as unread notifications and calendar event dots.
- **Role-Dedicated Dashboards & Admin Consoles**:
  - **Student Dashboard**: Registered events, recommended internships, mentors, and saved opportunities.
  - **Alumni Dashboard**: Mentorship inquiry management (accept/decline), published vacancies, and workshop hosting.
  - **Lecturer Dashboard**: Academic seminars, student engagement overview, and campus announcements.
  - **Admin Workspace**: Role verification queue (`/admin/verification`), account & permission management (`/admin/users`), and lecturer invitations (`/admin/invitations`).
- **Campus Community, Faculties, Events, Careers & Mentorship**:
  - Synchronized Zustand domain stores hydrated from Supabase via `DataBootstrap` with local cloned-fixture fallback when Supabase credentials are not configured.

---

## 2. Technology Stack

- **Core**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4, CSS Variables, Plus Jakarta Sans & Inter typography, Dark/Light theme support
- **Animation & Icons**: Framer Motion, Canvas Confetti, Lucide React
- **Routing & State**: React Router DOM v7 (lazy-loaded pages), Zustand v5
- **Forms & Charts**: React Hook Form, Zod, Recharts
- **Backend**: Supabase (PostgreSQL, Auth, Row Level Security, `SECURITY DEFINER` RPCs, Deno Edge Functions)

---

## 3. Project Structure

```text
Camply-CONNECT/
├── src/
│   ├── assets/                     # Brand mark and partner university logos
│   ├── components/
│   │   ├── animations/             # SplitText, SpotlightCard, Counter
│   │   ├── calendar/               # Homepage CalendarSidebar
│   │   ├── cards/                  # EventCard, AlumniCard, JobCard, MentorCard
│   │   ├── forms/                  # CreateEventModal, PostJobModal, RequestMentorshipModal
│   │   ├── layout/                 # Navbar, Footer, AppLayout, NotificationDropdown, UserProfileDropdown
│   │   ├── profile/                # InlineEdit and SkillsEditor for profile owner editing
│   │   └── ui/                     # Button, CamplyMark, Modal, RoleBadge, UserAvatar
│   ├── data/
│   │   ├── mockData.ts             # Offline prototype dataset
│   │   └── mockState.ts            # Clone-based mock factories
│   ├── features/
│   │   ├── auth/                   # AuthProvider, authService, LoginForm, useRequireAuthentication
│   │   ├── data/                   # DataBootstrap (domain store hydration)
│   │   ├── navigation/             # Role-aware LogoSidebar
│   │   ├── permissions/            # ProtectedRoute, PermissionGate, permissions matrix
│   │   └── theme/                  # ThemeProvider, ThemeToggle
│   ├── lib/
│   │   ├── supabase/               # Typed client, database.types, mappers, domain API and Storage modules
│   │   └── utils.ts                # Formatting and styling helpers
│   ├── pages/
│   │   ├── Admin/                  # AdminUsersPage, VerificationDashboard, LecturerInvitationsPage, AdminPlaceholder
│   │   ├── Alumni/                 # AlumniPage, AlumniProfilePage
│   │   ├── Auth/                   # Login, Register, ForgotPassword, ResetPassword, AccountAccessPages, Unauthorized
│   │   ├── Calendar/               # CalendarPage
│   │   ├── Careers/                # CareersPage
│   │   ├── Community/              # CommunityPage
│   │   ├── Dashboard/              # DashboardRedirect + Student, Alumni, Lecturer, Admin dashboards
│   │   ├── Events/                 # EventsPage, EventDetailPage
│   │   ├── Faculties/              # FacultiesPage
│   │   ├── Home/                   # HomePage, HeroSection, StatsSection, PartnersSection, CategoryPills
│   │   ├── Mentorship/             # MentorshipPage
│   │   └── Settings/               # SettingsPage
│   ├── store/                      # useAuthStore, useCareerStore, useCommunityStore, useEventStore, useMentorshipStore
│   ├── types/                      # Shared domain TypeScript interfaces
│   ├── App.tsx                     # Lazy-loaded routes & layout wrapper
│   ├── index.css                   # Tailwind CSS v4 tokens & theme styles
│   └── main.tsx                    # Entrypoint (ThemeProvider + AuthProvider)
├── supabase/
│   ├── migrations/
│   │   ├── 20261113000000_create_camply_schema.sql
│   │   │   # Base campus schema (tables, enums, indexes, triggers, baseline RLS)
│   │   └── 20261201000000_refine_auth_roles_and_permissions.sql
│   │       # RBAC tables, hardened RLS, SECURITY DEFINER RPCs, realtime, and avatar Storage policies
│   ├── functions/
│   │   ├── login-with-identifier/  # Rate-limited institutional ID login Edge Function
│   │   ├── admin-delete-user/      # Super-admin permanent account deletion Edge Function
│   │   └── clickup-workspace/      # Admin-only ClickUp API v2 proxy for Website CAMPLY-CONNECT
│   └── seed.sql                    # Sample universities, faculties, demo users, RBAC roles, events, and jobs
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 4. Prerequisites & Installation

- **Node.js**: `v18.0.0` or higher
- **npm**: `v9.0.0` or higher

```bash
cd Camply-CONNECT
npm install
cp .env.example .env.local
npm run dev
```

Build and preview for production:

```bash
npm run build
npm run preview
```

---

## 5. Sign-in & Demo Accounts

All accounts sign in through the unified `/login` page (`/admin-login` redirects to `/login`).

### Local Offline Demo Mode (when Supabase env vars are not set)

| Role | Identifier (ID or Email) | Password | Dashboard |
| :--- | :--- | :--- | :--- |
| **STUDENT** | `23100001` or `alex.student@student.com` | `student123` | `/dashboard/student` |
| **ALUMNI** | `sarah.alumni@alumni.com` or `ALM-2021-001` | `alumni123` | `/dashboard/alumni` |
| **LECTURER** | `0012345678` or `marcus.lecturer@lecture.com` | `lecturer123` | `/dashboard/lecturer` |

### Seeded Supabase Accounts (when `supabase/seed.sql` is applied)

| Role | Email | Institutional ID | Password |
| :--- | :--- | :--- | :--- |
| **STUDENT** | `alex.student@student.com` | `CS-2023-8891` | `student123` |
| **ALUMNI** | `sarah.alumni@alumni.com` | `ALM-2021-001` | `alumni123` |
| **LECTURER** | `marcus.lecturer@lecture.com` | `LEC-40918` | `lecturer123` |
| **ADMIN** | `admin@admin.com` | `ADM-001` | `admin123` |

---

## 6. Supabase Setup

1. Create a project at [supabase.com](https://supabase.com) and open the **SQL Editor** (or use Supabase CLI).
2. Run both migrations in order:
   1. `supabase/migrations/20261113000000_create_camply_schema.sql` (base tables, enums, indexes, and triggers)
   2. `supabase/migrations/20261201000000_refine_auth_roles_and_permissions.sql` (RBAC, hardened RLS policies, `SECURITY DEFINER` RPCs, realtime publication, and the public `avatars` Storage bucket)
3. (Optional for development/demo) Run `supabase/seed.sql` to populate universities, faculties, departments, companies, verified demo accounts (including the seeded super-admin), events, and job vacancies.
4. Deploy the Edge Functions and configure their server-only secrets:
   - Functions:
     - `supabase/functions/login-with-identifier`
     - `supabase/functions/admin-delete-user` (super-admin permanent account deletion with last-super-admin protection)
     - `supabase/functions/clickup-workspace` (admin-only ClickUp integration for Space `Website CAMPLY-CONNECT`)
   - Secrets:
     - `CAMPLY_APP_ORIGIN` (comma-separated allowed origins, e.g. `http://localhost:5173`)
     - `AUTH_RATE_LIMIT_SECRET` (at least 32 random bytes)
     - `CLICKUP_API_TOKEN` (ClickUp Personal API Token `pk_...`)
     - `CLICKUP_SPACE_NAME` (defaults to `Website CAMPLY-CONNECT`; optional `CLICKUP_SPACE_ID` / `CLICKUP_TEAM_ID` overrides)
     - `SUPABASE_SERVICE_ROLE_KEY` (provided automatically by Supabase)
5. Add only public browser variables to `.env.local` (never expose `SUPABASE_SERVICE_ROLE_KEY` in `VITE_*`):
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

---

## 7. Routes and Access Rules

| Route Group | Paths | Access |
| :--- | :--- | :--- |
| Public ecosystem | `/`, `/community`, `/faculties`, `/events`, `/events/:id`, `/calendar`, `/careers`, `/alumni`, `/alumni/:id`, `/profile/:id`, `/mentorship` | Public read; mutations require authentication and verified role permissions. |
| Authentication | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/admin-login`, `/account-status`, `/unauthorized` | Public (`/admin-login` redirects to `/login`). |
| Role & Verification | `/select-role`, `/verification-status`, `/settings`, `/announcements` | Authenticated members. |
| Role Dashboards | `/dashboard`, `/dashboard/student`, `/dashboard/alumni`, `/dashboard/lecturer` | Approved role required (`ProtectedRoute`). |
| Administration | `/admin`, `/admin/users`, `/admin/verification`, `/admin/invitations`, `/admin/events`, `/admin/careers`, `/admin/moderation`, `/admin/analytics`, `/admin/settings` | Approved `ADMIN` with matching `admin_permissions` grant. |
| Fallback | `*` | 404 Not Found page. |

---

## 8. State & Supabase Integration Architecture

- **`AuthProvider` (`src/features/auth/AuthProvider.tsx`)**: Initializes the Supabase Auth session on app startup via `useAuthStore.initialize()` and syncs `onAuthStateChange` events.
- **`DataBootstrap` (`src/features/data/DataBootstrap.tsx`)**: Hydrates the 4 domain Zustand stores (`useEventStore`, `useCareerStore`, `useCommunityStore`, `useMentorshipStore`) via `src/lib/supabase/api/*` on mount and whenever the signed-in user changes.
- **Database Contract (`src/lib/supabase/database.types.ts` & `mappers.ts`)**: Typed across all 28 tables (base schema + RBAC/audit/invitation tables) and `SECURITY DEFINER` RPCs.

---

## 9. Verification Checklist

```bash
npm run build
```

Confirms TypeScript project compilation (`tsc -b`) and production Vite bundling (`vite build`) pass with zero errors.

---

## 10. License

This project was developed for the CAMPLY platform under the MIT License.

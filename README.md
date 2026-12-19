# NUVTRA

> A full-stack social media platform for sharing posts, following people, and staying in the loop — built with Next.js 15, TypeScript, PostgreSQL, Better Auth, and Vercel Blob.

[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791?logo=postgresql&logoColor=white)](https://neon.tech)
[![Better Auth](https://img.shields.io/badge/Auth-Better%20Auth-orange)](https://www.better-auth.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**Live demo:** [https://nuvtra.vercel.app](https://nuvtra.vercel.app)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Storage Setup (Vercel Blob)](#storage-setup-vercel-blob)
- [Demo Workflow](#demo-workflow)
- [API Overview](#api-overview)
- [Testing & Verification](#testing--verification)
- [Deployment](#deployment)
- [Known Limitations & Roadmap](#known-limitations--roadmap)
- [License](#license)

---

## Overview

**NUVTRA** is a self-contained social network application. Users create an account with a unique **handle** and password, publish text and multi-image posts, like and comment on posts, follow other users, send direct messages, receive in-app notifications, search for people and posts, and customize their profile with an avatar, display name, bio, and country (selected from a built-in ISO country list).

The application is designed to run entirely on **Vercel's Hobby tier**:

- **Authentication** is self-hosted with [Better Auth](https://www.better-auth.com) and stored in the same PostgreSQL database — no third-party auth provider, external domain, or paid service is required. Accounts are identified by a permanent, case-insensitive handle; Better Auth's required `email` column is populated internally with a synthetic `<hex-handle>@nuvtra.local` address that is never shown or editable.
- **Media uploads** are validated and re-encoded server-side, then written to **Vercel Blob** by an authenticated, rate-limited Next.js route handler.
- **Database** runs on any PostgreSQL provider (currently Neon), accessed through Drizzle ORM.
- **UI copy** is currently in Romanian. The app is responsive (desktop right-hand icon sidebar, mobile bottom navigation + drawer), includes a production PWA manifest/service worker, and runs as a dark/light themeable app.

> The live demo at [https://nuvtra.vercel.app](https://nuvtra.vercel.app) shows the current redesigned sign-in/sign-up flow (handle-based accounts), authenticated feed, post detail/comments, profiles, notifications, search, messages, Creator Studio, admin dashboard, and settings.

---

## Features

- **Handle & password authentication** — sign up, sign in, sign out, persistent sessions (Better Auth + secure HTTP-only cookies). Handles are unique, lowercased, immutable, and 3–50 characters (`[a-z0-9_.]`); the display name can be changed once every 14 days; passwords require at least 8 characters. Better Auth's required email field is filled with an internal, never-exposed synthetic address derived from the handle.
- **Guest browsing (read-only)** — visiting `/` opens `/feed` in guest mode for visitors, and visitors can also choose **„Continuă ca vizitator”** on the sign-in/sign-up pages to browse `/feed`, `/search`, `/post/:id`, and `/user/:id` without an account. Guests can read public posts, comments, profiles, stories, trending topics, search results, and follow suggestions; private/deleted accounts and moderated/draft content stay hidden. Posting, liking, commenting, saving, following, stories creation, uploads, messaging, notifications, saved collections, Creator Studio, Settings, and Admin remain locked behind authentication (UI actions redirect to sign-in and APIs return `401`), and guests see read-only nav controls with login/register links.
- **Profile country** — country selector backed by a built-in ISO country list (`src/lib/countries.ts`); stored as a country code and rendered with flags/labels across profiles, posts, search, messages, and suggestions.
- **Feed** — **Pentru tine** and **Urmărești** tabs; interest-ranked “For You” posts based on hashtags from liked, saved, and followed posts; cursor-based infinite scroll pagination (`(timestamp, id)` cursor) without loading every post into memory; following feed excludes the viewer's own posts.
- **Trending topics** — hashtag extraction on posts, `#hashtag` trending sidebar with counts, and hashtag search links.
- **Saved posts** — save/unsave posts, `/saved` page with cursor-paginated saved posts, and navbar shortcut.
- **Share** — native Web Share API when available, otherwise copy post link to clipboard with feedback.
- **Direct messages** — 1:1 conversations with unread counts, read-state tracking, emoji picker, cursor-loaded message history, visibility-aware polling (8s for the open thread, 15s for conversation lists), a floating desktop panel (`lg+`), and a full `/messages` page on mobile. New messages create/update a single unread `MESSAGE` notification per sender/thread (with an optional local sound cue), and blocked/private-account rules prevent messaging.
- **Stories** — image/caption stories that expire automatically after 24 hours, viewer modal, and author-only deletion.
- **Collections** — saved posts can be organized into named collections (1–50 characters, unique per user) with ownership checks and paginated collection views.
- **Mentions & hashtags** — `@username` mentions create notifications and link to profiles; `#hashtags` link to search and power trending topics.
- **Verification** — `verified` flag on users with a verified badge across posts, profiles, search, messages and suggestions (managed server-side, not self-editable).
- **Follow suggestions** — recommended accounts ranked by mutual connections and follower count, excluding self and already-followed users; profile follower/following lists open in modals with cursor pagination via `/api/users/follows`.
- **Creator Studio** — `/creator` dashboard with totals, 14-day audience growth charts, per-post analytics (unique views, likes, comments, bookmarks) and post management actions (publish now, pin/unpin, delete).
- **Pinned posts** — authors can pin one post at a time with server-side ownership checks; pinned posts are badged and sorted first on profiles.
- **Rich media posts** — up to 4 images per post in a responsive gallery, stored in `media_urls` with validation.
- **Drafts & scheduled posts** — API supports `status` (`published`/`draft`/`scheduled`) and future `scheduledAt`; drafts stay hidden from feeds/search/other users until published; due scheduled posts are published by the `/api/cron/publish-scheduled` Vercel Cron job (configure `CRON_SECRET`). Creator Studio can publish a draft/scheduled post immediately (there is no draft/scheduling composer UI yet).
- **Post & profile view tracking** — deduplicated per viewer with `post_view` and `profile_view` tables powering creator analytics; profile views of private accounts are only tracked for followers, and self-views are skipped.
- **Safety & moderation** — report and block tables/APIs (reporting the user's own content is rejected; reports are unique per reporter/target), `moderation_status` on posts/comments with visibility filtering, soft deletion for posts and accounts, database content-length constraints, and block/private-account gating enforced in API routes (feeds, search, post detail, comments, likes, follows, saves, collections, stories, views and messaging). Public API responses use explicit DTO/column allow-lists (no emails, roles, passwords, tokens, drafts or notifications of other users; post DTOs strip internal moderation/scheduling fields), and request bodies are validated with Zod.
- **Notification lifecycle** — in-app notifications for `LIKE`, `COMMENT`, `FOLLOW`, `MENTION`, and `MESSAGE`; partial unique indexes prevent duplicate active like/follow notifications; unliking/unfollowing removes the corresponding notification so a later re-like/re-follow creates a fresh notification; message notifications are updated in place per unread thread; ownership-checked read state and mark-all-read.
- **Navigation & notifications UX** — unread dots in desktop/mobile navigation, notification sound (unlocked after first user interaction), 20s visibility-aware notification polling paused while the tab is hidden, and desktop floating DM panel opened directly from message notifications.
- **Admin Dashboard** — role-protected `/admin` dashboard with platform stats, report queue actions (review/dismiss/hide/restore content), user management (verify/unverify, promote/demote, soft-delete/restore), DB query monitor, and desktop/mobile navbar shortcut for admins.
- **Security hardening** — database-backed rate limiting for auth, posts, comments, uploads, messages, likes, follows, blocks, reports, and view tracking; same-origin CSRF checks on mutating API requests; magic-byte image validation and server-side re-encoding; server-side authorization audit; session-token stripping from auth API responses; account data export + deletion controls in Settings; robots.txt/sitemap.xml limited to public entry pages.
- **Performance & monitoring** — 60s cached public profile identity/counts with tag invalidation on mutations (`unstable_cache` + `revalidateTag`), paginated profile posts and follower/following lists, optimized Next.js image delivery (AVIF/WebP, long cache TTL, responsive `sizes`, lazy avatars), aggregated like counts/liked-by-viewer and comment counts instead of loading all like or comment rows, guarded indexed scheduled-post publishing, `pg_trgm` GIN indexes for user/post search and hashtags, visibility-aware polling instead of SSE, admin database query monitor (normalized query shapes, no params), and loading skeletons + error boundaries across routes.
- **Posts** — create, edit, and soft-delete multi-image posts (up to 4 images); server-side ownership checks on mutations.
- **Interactions** — optimistic like/unlike with pending-state guards and database-level duplicate prevention; add comments with validation.
- **Comments** — paginated loading, deletion by author, server-side length/ownership validation.
- **Following** — follow/unfollow with unique relationship constraints, self-follow prevention (API + DB check constraint), and indexed relationship columns.
- **Profiles** — handle, display name, bio (≤500 chars), avatar upload, country, joined date, privacy toggle, follower/following modals, paginated profile posts; profile URLs accept either user ID or handle (`/user/:id` or `/user/:username`), and the current user gets a profile edit shortcut.
- **Search** — debounced client search (350 ms), authenticated SQL `ILIKE` queries with escaped wildcards, `pg_trgm` GIN indexes for users/posts/hashtags, and cursor pagination for users and posts.
- **Uploads** — server-side authenticated uploads to Vercel Blob with MIME allow-list, 4 MB limit, and **magic-byte content detection** (JPEG/PNG/GIF/WebP) so spoofed files are rejected. Images are re-encoded with `sharp` (rotate, max 8192×8192 / 40 MP input, max 2048px output, EXIF/GPS stripped); managed blobs are cleaned up when media is removed or posts/stories/avatars are deleted/replaced.
- **Responsive UI & PWA** — Tailwind CSS, shadcn/Radix components, light/dark theme toggle; desktop right-hand icon sidebar with tooltips, mobile bottom navigation + hamburger drawer, scroll-locking dialogs, and a production service worker (`public/sw.js`) with web app manifest and icons. The service worker uses network-first for navigations/Next.js assets and cache-first for static files, and is unregistered in development to avoid stale dev caches.
- **SEO metadata routes** — `/robots.txt` and `/sitemap.xml` are public (allowed in middleware), point to the configured site URL, and only expose the public entry/auth pages.
- **Server-side authorization** — API routes derive the current user from the session instead of trusting client-supplied IDs.
- **Vercel-ready** — Vercel Blob storage, Vercel Postgres/Neon-compatible env vars, no external auth service.

---

## Architecture

```mermaid
flowchart LR
    Browser["Browser / Next.js Client"]

    subgraph Vercel["Vercel (Hobby tier)"]
        Middleware["Middleware<br/>cookie gate"]
        NextApp["Next.js App Router<br/>Server Components + Route Handlers"]
        AuthAPI["Better Auth<br/>/api/auth/[...all]"]
        UploadAPI["Server upload API<br/>/api/upload (auth + magic-byte validation)"]
        Logic["Feature APIs<br/>posts · comments · likes · follows · notifications · creator · admin"]
    end

    subgraph Data["Managed services"]
        DB[("PostgreSQL / Neon")]
        Blob["Vercel Blob<br/>public image storage"]
    end

    Browser -->|HTTPS| Middleware --> NextApp
    NextApp --> AuthAPI
    NextApp --> UploadAPI
    NextApp --> Logic
    AuthAPI -->|sessions, accounts, users| DB
    Logic -->|Drizzle ORM| DB
    Browser -->|multipart upload| UploadAPI
    UploadAPI -->|validated server put| Blob
    Logic -->|saves blob URL| DB
    NextApp -->|renders images from| Blob
```

### Authentication flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js (Vercel)
    participant A as Better Auth
    participant D as PostgreSQL

    B->>N: Submit handle + password
    Note over B,N: Client maps handle to synthetic\n<hex-handle>@nuvtra.local
    B->>N: POST /api/auth/sign-in/email
    N->>A: rate limit + verify password hash
    A->>D: load user/account, create session
    D-->>A: session record
    A-->>B: Set-Cookie (HTTP-only session token)
    B->>N: GET /feed (cookie)
    N->>A: auth.api.getSession(headers)
    A->>D: validate session token
    N-->>B: authenticated page
```

### Guest access flow

Guests are simply requests without a Better Auth session cookie — there is no anonymous database user.

```mermaid
sequenceDiagram
    participant G as Guest browser
    participant M as Middleware
    participant P as Public page
    participant API as Public read API
    participant DB as PostgreSQL

    G->>M: GET / or /feed, /search, /post/:id, /user/:id
    M->>P: allowed public route (no session cookie needed)
    P->>API: GET feed / post / comments / profile / search / stories / trending / suggestions
    API->>DB: query with viewerId = null
    DB-->>API: public published/visible rows only
    API-->>P: public DTOs (no email/role/internal fields)
    P-->>G: read-only UI + guest banner + auth prompts
    G->>M: GET /settings or /creator or /messages or /saved or /admin
    M-->>G: 307 redirect to /sign-in?redirect=...
    G->>API: POST like / comment / create / follow / upload
    API-->>G: 401 Unauthorized
```

Middleware whitelists `/`, `/sign-in`, `/sign-up`, `/feed`, `/search`, `/post/:id`, `/user/:id` (single segment), `/robots.txt`, and `/sitemap.xml`; everything else requires a session. Public read routes accept a nullable viewer: when no session exists, `getHiddenAuthorIds(null)` hides deleted and private authors, `canViewAuthorContent(null, authorId)` denies private/deleted authors, and post/feed queries return only `published`, `visible`, non-deleted rows with `saved: false`, `likedByMe: false`, and no `suggested` personalization. Guest UI hides/locks auth-only actions, and locked interactions navigate to `/sign-in` while the corresponding mutation APIs remain `401`.

### Data model

Core tables are prefixed with `nuvtra_`. Accounts identify by unique `username` (handle); the `nuvtra_user.email` column is retained for Better Auth's internal requirement and stores a synthetic `<hex-handle>@nuvtra.local` value (migration `0009`) that is never returned to other users or editable. Notification types include `LIKE`, `COMMENT`, `FOLLOW`, `MENTION`, and `MESSAGE`.

```mermaid
erDiagram
    nuvtra_user ||--o{ nuvtra_post : authors
    nuvtra_user ||--o{ nuvtra_comment : writes
    nuvtra_user ||--o{ nuvtra_like : gives
    nuvtra_user ||--o{ nuvtra_follow : follows
    nuvtra_user ||--o{ nuvtra_session : has
    nuvtra_user ||--o{ nuvtra_account : has
    nuvtra_post ||--o{ nuvtra_comment : has
    nuvtra_post ||--o{ nuvtra_like : has
    nuvtra_user ||--o{ nuvtra_notification : receives
    nuvtra_user ||--o{ nuvtra_saved_post : saves
    nuvtra_user ||--o{ nuvtra_collection : owns
    nuvtra_user ||--o{ nuvtra_story : posts
    nuvtra_user ||--o{ nuvtra_message : sends
    nuvtra_user ||--o{ nuvtra_report : files
    nuvtra_user ||--o{ nuvtra_block : blocks
    nuvtra_user ||--o{ nuvtra_post_view : views
    nuvtra_user ||--o{ nuvtra_profile_view : views
    nuvtra_collection ||--o{ nuvtra_collection_post : contains
    nuvtra_post ||--o{ nuvtra_saved_post : saved_as
    nuvtra_post ||--o{ nuvtra_collection_post : collected_as
    nuvtra_post ||--o{ nuvtra_post_view : viewed_as

    nuvtra_user {
        varchar id PK
        varchar name
        timestamp name_changed_at
        varchar username UK
        varchar email UK "internal synthetic handle-derived value"
        boolean email_verified
        boolean verified
        boolean is_private
        varchar role
        varchar avatar
        varchar image
        text bio
        varchar location "ISO country code"
        timestamp created_at
        timestamp updated_at
        timestamp deleted_at
    }
    nuvtra_post {
        uuid id PK
        text content
        varchar image_url
        text[] media_urls
        text[] hashtags
        text[] mentions
        post_status status
        timestamp scheduled_at
        boolean pinned
        moderation_status moderation_status
        varchar author_id FK
        timestamp timestamp
        timestamp deleted_at
    }
    nuvtra_comment {
        uuid id PK
        text content
        text[] mentions
        moderation_status moderation_status
        uuid post_id FK
        varchar author_id FK
    }
    nuvtra_like {
        uuid id PK
        varchar user_id FK
        uuid post_id FK
    }
    nuvtra_follow {
        uuid id PK
        varchar follower_id FK
        varchar following_id FK
    }
    nuvtra_notification {
        uuid id PK
        notification_type type "LIKE|COMMENT|FOLLOW|MENTION|MESSAGE"
        text message
        varchar user_id FK
        varchar created_by_id FK
        uuid post_id FK
        boolean is_read
        timestamp timestamp
    }
    nuvtra_session {
        varchar id PK
        varchar token UK
        varchar user_id FK
        timestamp expires_at
    }
    nuvtra_account {
        varchar id PK
        varchar user_id FK
        text account_id
        text provider_id
        text password
    }
    nuvtra_saved_post {
        uuid id PK
        varchar user_id FK
        uuid post_id FK
    }
    nuvtra_collection {
        uuid id PK
        varchar user_id FK
        varchar name
    }
    nuvtra_collection_post {
        uuid id PK
        uuid collection_id FK
        uuid post_id FK
    }
    nuvtra_story {
        uuid id PK
        varchar author_id FK
        varchar image_url
        text caption
        timestamp expires_at
    }
    nuvtra_message {
        uuid id PK
        varchar sender_id FK
        varchar recipient_id FK
        text content
        timestamp read_at
        timestamp created_at
    }
    nuvtra_report {
        uuid id PK
        varchar reporter_id FK
        report_target_type target_type
        varchar target_id
        varchar reason
        report_status status
    }
    nuvtra_block {
        uuid id PK
        varchar blocker_id FK
        varchar blocked_id FK
    }
    nuvtra_rate_limit {
        varchar key PK
        integer count
        timestamp window_start
    }
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 18, TypeScript |
| Styling | Tailwind CSS, shadcn/ui, Radix UI, `next-themes` |
| Database | PostgreSQL (Neon), Drizzle ORM / Drizzle Kit |
| Authentication | Better Auth (handle-mapped email + password, DB-backed sessions) |
| File storage | Vercel Blob (`@vercel/blob`) + `sharp` image processing |
| Validation / env | Zod, `@t3-oss/env-nextjs` |
| PWA | Web app manifest + custom service worker (`public/sw.js`) |
| Testing | Vitest, React Testing Library, Playwright |
| Deployment | Vercel (Hobby tier) + GitHub Actions CI gate |
| Linting / formatting | ESLint, Prettier |

---

## Project Structure

```text
.
├── .github/workflows/ci.yml      # unit · integration · e2e · build · gated deploy
├── .env.example                  # Example environment variables
├── drizzle/
│   ├── 0000_init.sql             # Idempotent base schema (fresh + pre-auth upgrade)
│   ├── 0001_db_hardening.sql     # Constraints and indexes
│   ├── 0002_feed_features.sql    # Hashtags, saved posts
│   ├── 0003_social_interactions.sql # Messages, stories, collections, mentions, verification
│   ├── 0004_creator_experience.sql  # Analytics views, pinned/media/status/scheduled posts
│   ├── 0005_safety_moderation.sql   # Reports, blocks, moderation, soft delete, privacy, checks
│   ├── 0006_admin_role.sql       # user/admin role + check constraint
│   ├── 0007_rate_limits.sql      # Database-backed rate limit buckets
│   ├── 0008_neat_praxagora.sql   # user.name_changed_at
│   ├── 0009_username_handle_emails.sql # Rewrite user emails to handle-derived internal addresses
│   ├── 0010_sturdy_marrow.sql    # Add MESSAGE notification type
│   ├── 0011_performance_security_indexes.sql # pg_trgm/GIN, scheduled, hashtag, message indexes
│   └── meta/                     # Drizzle migration metadata
├── e2e/app.spec.ts               # Playwright end-to-end tests
├── scripts/vercel-ignore-build.mjs # Deployment gate based on required CI checks
├── tests/
│   ├── setup.ts                  # Env loading + jest-dom setup
│   ├── unit/                     # Vitest, RTL and helper unit tests
│   └── integration/              # Route handler + PostgreSQL integration tests
├── vitest.config.ts
├── playwright.config.ts
├── public/
│   ├── icons/ · web-app-manifest-*.png · default-avatar.png
│   └── sw.js                     # PWA service worker (network-first nav, cache-first static)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/            # Overview, moderation, reports, users, db-monitor
│   │   │   ├── auth/[...all]/    # Better Auth handler + rate limit + token sanitization
│   │   │   ├── blocks/           # GET block list / POST block or unblock
│   │   │   ├── collections/      # Collections list/create/add/remove/delete/posts
│   │   │   ├── comments/         # Create / delete / paginated list
│   │   │   ├── creator/          # Creator analytics
│   │   │   ├── follow/           # Follow / unfollow / check / suggestions
│   │   │   ├── followers/ · following/ # Legacy raw follow-list endpoints
│   │   │   ├── like/             # Like / unlike
│   │   │   ├── messages/         # Send / thread / conversations
│   │   │   ├── notifications/    # List / mark one / mark all read
│   │   │   ├── posts/            # Create, update, delete, feed, detail, pin, publish, save, saved, trending, view
│   │   │   ├── profile/          # Profile view tracking
│   │   │   ├── reports/          # Report posts/comments/users (self-report rejected)
│   │   │   ├── search/           # Users / posts search (auth, trigram-indexed)
│   │   │   ├── stories/          # 24h stories list/create/delete
│   │   │   ├── upload/           # Server-side validated/re-encoded upload to Vercel Blob
│   │   │   └── users/            # Get, update, delete, export, follows, posts
│   │   ├── admin/ · creator/ · messages/ · saved/ · feed/ · post/[post-id]/ · user/[user-id]/ · search/ · settings/ · sign-in/ · sign-up/
│   │   ├── robots.ts · sitemap.ts # Public crawler metadata routes
│   │   ├── loading.tsx · error.tsx # Skeleton + error boundary UX
│   │   └── layout.tsx · manifest.json
│   ├── components/               # AppShell, NavbarWrapper, DirectMessagesPanel, EmojiPicker,
│   │                             # ProfileFollowLists, ProfilePosts, Post, StoriesBar, Admin UI…
│   ├── lib/
│   │   ├── auth-client.ts        # Better Auth React client
│   │   ├── countries.ts · user.ts · validation.ts · post-mapper.ts
│   │   ├── cursor.ts · hashtags.ts · mentions.ts · upload.ts · db-errors.ts
│   │   ├── notifications.ts · polling.ts · sound.ts · site-url.ts
│   │   └── utils.ts
│   ├── server/
│   │   ├── auth.ts               # Better Auth server instance + handle hooks
│   │   ├── session.ts · users.ts · visibility.ts · admin.ts · blocks.ts
│   │   ├── mentions.ts · rate-limit.ts · blob-cleanup.ts
│   │   ├── profiles.ts           # Cached public profile identity/counts
│   │   ├── profile-posts.ts      # Paginated profile posts (pinned-first)
│   │   ├── post-stats.ts         # Aggregated comments/likes + DTO shaping
│   │   ├── publish-scheduled.ts  # Lazy scheduled post publishing
│   │   └── db/
│   │       ├── index.ts · monitor.ts · schema.ts
│   ├── env.js
│   └── middleware.ts             # Auth redirects + guest/public routes + same-origin CSRF guard
├── drizzle.config.ts
├── package.json
├── LICENSE (MIT)
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js 20+** (`engines.node` is `>=20.0.0`; `.nvmrc` pins Node 22 to match the Vercel deployment)
- **pnpm** — this is the only supported package manager. `packageManager` is pinned to pnpm 9.12.3 and the repository uses `pnpm-lock.yaml` (no npm lockfile).
- PostgreSQL database (local Docker or Neon)
- Vercel Blob store (public access) for image uploads

Use Node 22 (recommended) or Node 20 LTS. Node 18 is not supported by the current toolchain.

### Install dependencies

```bash
pnpm install
```

> If your pnpm version tries to switch to a pinned binary that is unavailable on your platform (e.g. Android/Termux), run with `--config.pmOnFail=ignore`.

### Create local environment file

```bash
cp .env.example .env
```

Fill in the variables described in [Environment Variables](#environment-variables).

### Apply the database schema

```bash
pnpm db:migrate
# or, for rapid local iteration:
pnpm db:push
```

The included `drizzle/0000_init.sql` migration is idempotent: it creates all `nuvtra_*` tables on a fresh database and adds the Better Auth columns/tables to an existing pre-auth database.

### Start the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). You will be redirected to `/sign-in`; create an account at `/sign-up`.

---

## Environment Variables

Validated in [`src/env.js`](./src/env.js). `NEXT_PUBLIC_SITE_URL` and `DB_MONITOR_LOG` are read directly via `process.env` by [`src/lib/site-url.ts`](./src/lib/site-url.ts) and the DB monitor respectively.

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_URL` | Yes | PostgreSQL connection string (pooled Neon/Vercel Postgres URL is fine). |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign Better Auth tokens/cookies. At least 32 characters. Generate with `openssl rand -base64 32`. |
| `BLOB_READ_WRITE_TOKEN` | Yes | Vercel Blob read/write token. Added automatically when a Blob store is connected to the Vercel project. |
| `ALLOWED_MEDIA_HOSTS` | No | Comma-separated extra hostnames allowed for media URLs (Vercel Blob, GitHub are allowed by default). |
| `NEXT_PUBLIC_ANALYTICS_SRC` · `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` | No | Optional analytics script URL and site ID. No analytics script is loaded unless both are set. |
| `BETTER_AUTH_URL` | No (recommended) | Public base URL used by Better Auth (e.g. `http://localhost:3000`, `https://nuvtra.vercel.app`). When omitted, falls back to `VERCEL_URL` or localhost. Also preferred as the base URL for `robots.txt`/`sitemap.xml`. |
| `NEXT_PUBLIC_SITE_URL` | No | Public base URL fallback for `robots.txt`/`sitemap.xml` when `BETTER_AUTH_URL` is not set (then `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, or localhost). |
| `NODE_ENV` | No | `development`, `test`, or `production` (defaults to `development`). |
| `DB_MONITOR_LOG` | No | Set to `true` to emit structured normalized DB query logs (no parameters). |
| `E2E_BASE_URL` | No | Run Playwright tests against an already-running server/deployment instead of auto-starting `pnpm dev`. |

CI/deployment variables (not needed for local dev): `GITHUB_TOKEN` on Vercel (used by the Ignore Build Step gate to read check runs) and `VERCEL_DEPLOY_HOOK_URL` as a GitHub Actions repository secret.

Neon/Vercel Postgres integrations also provide aliases such as `DATABASE_URL`, `PGHOST`, `PGUSER`, etc. The app reads `POSTGRES_URL` directly; these additional variables can remain in the environment.

---

## Database Setup

- Schema lives in [`src/server/db/schema.ts`](./src/server/db/schema.ts) and uses the `nuvtra_` table prefix.
- Drizzle config: [`drizzle.config.ts`](./drizzle.config.ts) (filters to `nuvtra_*`).
- Migrations: [`drizzle/`](./drizzle) — apply with `pnpm db:migrate`. Latest migrations:
  - `0008_neat_praxagora.sql` — adds `user.name_changed_at` for the two-week display-name change cooldown.
  - `0009_username_handle_emails.sql` — rewrites existing account emails to handle-derived internal `@nuvtra.local` addresses (accounts now authenticate by handle).
  - `0010_sturdy_marrow.sql` — adds `MESSAGE` to the `notification_type` enum.
  - `0011_performance_security_indexes.sql` — enables `pg_trgm` and adds GIN indexes for `username`/`name`/`bio`/post `content` search and post `hashtags`, a partial index for due scheduled posts, and a message conversation index.
- Constraints and indexes added across `drizzle/0001_db_hardening.sql`, `0005_safety_moderation.sql`, and `0011_performance_security_indexes.sql`:
  - Unique `(user_id, post_id)` on likes and saved posts, unique `(follower_id, following_id)` on follows, unique collection name per user, unique `(post_id, viewer_id)` and `(profile_user_id, viewer_id)` on view tables, unique collection-post pairs.
  - Check constraints preventing self-follows (`follower_id <> following_id`) and self-blocks (`blocker_id <> blocked_id`).
  - Partial unique indexes preventing duplicate active LIKE and FOLLOW notifications.
  - B-tree/GIN indexes for post author/timestamp/cursor (`(timestamp, id)`), comment post/timestamp/cursor, like/follow lookup columns, notification recipient/unread state, session user IDs, message sender/recipient/created, scheduled posts, hashtags, and trigram search.
  - Database length/limit checks: post content 1–5000 chars + max 4 media items, comment 1–1000, message 1–2000, collection name 1–100, story caption ≤300, user username/email/bio/location limits, report reason/details limits; unique report per reporter/target, unique blocks, no self-blocks.
  - Moderation status enum on posts/comments (`visible`/`pending`/`hidden`/`removed`), report/post status enums, soft-delete timestamps for posts/accounts, `users.is_private`, and admin role check (`user`/`admin`).
- Useful commands:

```bash
pnpm db:generate   # generate a new migration from schema changes
pnpm db:migrate    # apply pending migrations
pnpm db:push       # push schema directly (development)
pnpm db:studio     # open Drizzle Studio
```

- Optional local Postgres via Docker: `./start-database.sh`.

---

## Storage Setup (Vercel Blob)

Images (post images and profile avatars) are validated and uploaded server-side to Vercel Blob:

1. In Vercel, open **Storage → Create → Blob**, create a **public** store (e.g. `nuvtra-uploads`), and connect it to the project for Production, Preview, and Development.
2. Vercel adds `BLOB_READ_WRITE_TOKEN` to the project environment; run `vercel env pull .env.local` or copy the token into `.env` for local development.
3. Upload flow:
   - Client sends a multipart file to `POST /api/upload` (requires an authenticated session and is rate limited).
   - The route restricts uploads to `image/jpeg`, `image/png`, `image/webp`, `image/gif`, max 4 MB, checks magic bytes, then re-encodes with `sharp` (rotates, rejects inputs over 8192×8192 or 40 MP, resizes to max 2048px inside the bounds, strips EXIF/GPS metadata) before writing to Vercel Blob.
   - Media URLs in posts/stories/avatars are restricted to the app's Vercel Blob host (plus configured `ALLOWED_MEDIA_HOSTS`), and managed blobs are deleted when media is removed, posts/stories are deleted, or avatars/accounts are replaced/deleted.

> For local testing without a Blob store, the rest of the app works, but image uploads will fail because `BLOB_READ_WRITE_TOKEN` is required by env validation.

---

## Demo Workflow

A quick end-to-end walkthrough of the live application:

1. **Create an account or browse as guest** — go to `/sign-up`, enter a handle (3–50 chars `[a-z0-9_.]`, unique and permanent), display name, password (min. 8 characters), country, and optional bio, then submit. You sign in with the handle (case-insensitive), not an email. To explore without an account, press **„Continuă ca vizitator”** on `/sign-in` or `/sign-up`; you can read public posts/profiles/search/stories, while write/interaction features redirect to sign-in.
2. **Explore the feed** — you land on `/feed`; create a text post or attach up to 4 images via **„Încarcă poza”**, switch between **Pentru tine** and **Urmărești**, and browse stories/trending topics/suggestions.
3. **Interact** — like a post (optimistic UI, duplicate-safe), open a post to add/delete comments, edit/pin/delete your own posts, and check notifications in the navbar bell/mobile drawer.
4. **Follow users** — open a profile from a post author or search results (`/user/:id` or `/user/:username`), press **„Urmărește”**, and open the follower/following modals to paginate lists.
5. **Message someone** — use **„Trimite mesaj”** on a profile (where allowed by privacy/block rules) or the navbar message icon; on desktop `lg+` the floating panel opens, while mobile uses `/messages`. Emoji picker and older-message cursor loading are available.
6. **Search** — use the navbar search to find users and posts.
7. **Customize your profile** — open `/settings` from your profile/drawer, update display name (at most once every 14 days), bio, country, privacy toggle, or avatar, then save. Handle is read-only. Export or delete the account from the same page.
8. **Creator & admin** — open `/creator` for your analytics/draft publishing/pinning, and `/admin` (admins only) for moderation, reports, user management, and DB monitor.
9. **Sign out** — use the logout icon in the sidebar/drawer; you will be returned to `/sign-in`.

---

## API Overview

All mutating routes authenticate the request server-side via Better Auth session cookies; unauthenticated mutations return `401`. Guest-readable read routes (`GET /api/posts/get` for the For You feed, `GET /api/posts/get/[post-id]`, `GET /api/comments/get`, `GET /api/users/posts`, `GET /api/users/follows`, `GET /api/search/users`, `GET /api/search/posts`, `GET /api/posts/trending`, `GET /api/stories`, `GET /api/follow/suggestions`) work without a session, while `GET /api/posts/get?tab=following` and all private/personal endpoints require auth. Private-account/block visibility is enforced server-side on reads and mutations. Public user DTOs expose only `id`, `name`, `username`, `avatar`, `image`, `bio`, `location`, `verified`, `isPrivate`, and `createdAt` — never `email`, `role`, or deletion state. Post DTOs omit `deletedAt`, `moderationStatus`, `status`, and `scheduledAt`, and aggregate `likesCount`/`likedByMe`/`commentsCount` instead of full like rows.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET/POST` | `/api/auth/[...all]` | Better Auth endpoints (sign-up, sign-in, sign-out, session). Clients map handle to Better Auth's internal email field; sign-in/sign-up are rate limited; JSON responses strip top-level `token` and `session.token`. |
| `POST` | `/api/upload` | Authenticated multipart image upload; validates MIME, size ≤ 4 MB, magic bytes, re-encodes with `sharp` (max 8192×8192 / 40 MP input, max 2048px output, metadata stripped), then writes to Vercel Blob |
| `POST` | `/api/users/get` | Fetch own profile (includes `followerCount`/`followingCount`/`nameChangedAt`) or another user's public profile (auth; blocked users return `404`) |
| `POST` | `/api/users/update` | Update current user's display name (once per 14 days), bio, country, avatar, and privacy toggle; handle/email are immutable |
| `GET` | `/api/users/follows` | Cursor-paginated follower/following list: `?type=followers\|following&userId=...&limit&cursor` → `{ users, nextCursor }` (respects private/block rules; guests get `[]` for private profiles and public lists for public profiles) |
| `GET` | `/api/users/posts` | Cursor-paginated visible published posts for a profile (`?userId=...&limit&cursor`), pinned-first, respects private/block rules; guest-accessible for public profiles |
| `POST` | `/api/posts/create` | Create post; accepts `bodyText`/`image`/`mediaUrls` (≤4), `status` (`published`/`draft`/`scheduled`) and future `scheduledAt` |
| `POST` | `/api/posts/update` | Edit own post content/media (ownership enforced) |
| `POST` | `/api/posts/delete` | Soft-delete own post (sets `deleted_at`, cleans up managed media, excluded from feeds/search/profiles) |
| `POST` | `/api/posts/publish` | Publish own draft/scheduled post now |
| `POST` | `/api/posts/pin` | Toggle pin on own post (only one pinned per author) |
| `POST` | `/api/posts/view` | Record deduplicated post view (skips self/private non-followers/blocked; rate limited) |
| `POST` | `/api/profile/view` | Record deduplicated profile view (skips self/blocked; private accounts tracked for followers only) |
| `GET` | `/api/creator/analytics` | Creator totals, per-post metrics, and 14-day audience growth (also lazily publishes due scheduled posts) |
| `GET` | `/api/posts/get` | Cursor-paginated feed: `?tab=for-you\|following&limit=10&cursor=...` → `{ posts, nextCursor }`; For You works for guests (public posts only), following tab requires auth |
| `GET` | `/api/posts/saved` | Cursor-paginated saved posts for current user |
| `POST` | `/api/posts/save` · `/api/posts/unsave` | Save or unsave a post (unique per user/post) |
| `GET` | `/api/posts/trending` | Top hashtags from the last 30 days with post counts; guest-accessible, excludes private/deleted authors |
| `GET` | `/api/posts/get/[post-id]` | Post detail with public author, like summary, and first 20 comments + `commentsNextCursor`; guest-accessible for published public posts |
| `POST` | `/api/comments/create` | Comment on a post (trimmed, 1–1000 chars; mention notifications) |
| `POST` | `/api/comments/delete` | Delete own comment |
| `GET` | `/api/comments/get` | Cursor-paginated comments for a post (`?postId=...&limit=...&cursor=...`); guest-accessible when the post is published public/visible |
| `POST` | `/api/like/create` · `/api/like/delete` | Like / unlike a post (idempotent, notification lifecycle maintained) |
| `POST` | `/api/follow/create` · `/api/follow/delete` | Follow / unfollow a user (self-follow rejected; notification lifecycle maintained) |
| `GET` | `/api/follow/check` | Check whether current user follows a user |
| `GET` | `/api/follow/suggestions` | Follow suggestions ranked by mutual follows and followers; guest-accessible (ranked by followers, `mutual: 0`) |
| `POST` | `/api/messages/send` | Send a direct message (rate limited; rejects self/blocked/private non-followers; updates/creates unread `MESSAGE` notification) |
| `GET` | `/api/messages/get` | Cursor-paginated thread with a user; marks incoming messages and message notifications read |
| `GET` | `/api/messages/conversations` | Recent conversations with last message and unread count |
| `GET` | `/api/stories` | List active (non-expired) stories; guest-accessible, hides private/deleted authors |
| `POST` | `/api/stories` | Create a 24h story (image required, caption ≤ 300 chars) |
| `POST` | `/api/stories/delete` | Delete own story |
| `GET` | `/api/collections` | List own collections with item counts |
| `POST` | `/api/collections` | Create a collection (1–50 chars, unique per user) |
| `POST` | `/api/collections/add` · `/api/collections/remove` · `/api/collections/delete` | Manage collection items/collections (ownership enforced) |
| `GET` | `/api/collections/posts` | Cursor-paginated posts inside an owned collection |
| `POST` | `/api/reports` | Report a post, comment, or user (unique per reporter/target; self-report rejected; reason 1–100, details ≤1000) |
| `GET` | `/api/blocks` | List blocks for current user |
| `POST` | `/api/blocks` | Block or unblock a user with `{ userId, blocked?: boolean }` (no self-block; rate limited) |
| `POST` | `/api/notifications/get` | List current user's unread notifications (includes creator public fields) |
| `POST` | `/api/notifications/mark-read` · `/api/notifications/mark-all-read` | Mark one notification or all read (ownership enforced) |
| `GET` | `/api/search/users` · `/api/search/posts` | Case-insensitive `ILIKE` search with cursor pagination (`?searchQuery=...&limit&cursor=...`) → `{ users/posts, nextCursor }`; guests allowed, private/blocked content hidden |
| `POST` | `/api/followers/get` · `/api/following/get` | Legacy authenticated raw follow-list endpoints (`{ userId? }`, `Cache-Control: private, no-store`); UI uses `/api/users/follows` |
| `POST` | `/api/users/delete` | Soft-delete current account, revoke sessions, and clean up avatar blob |
| `GET` | `/api/users/export` | Download JSON export of own profile/posts/comments/likes/follows/saved/collections/stories/messages (no credentials, accounts, sessions, or tokens; `Cache-Control: no-store`) |
| `GET` | `/api/admin/overview` | Admin stats, reports queue and users list (admin only) |
| `POST` | `/api/admin/moderate` | Set moderation status on a post/comment (admin only) |
| `POST` | `/api/admin/reports/update` | Review/dismiss/reopen a report (admin only) |
| `POST` | `/api/admin/users/update` | Verify, change role, soft-delete/restore a user (admin only; self-demotion/self-delete blocked) |
| `GET` | `/api/admin/db-monitor` | In-memory DB query monitor metrics (admin only) |

Non-API public metadata routes: `GET /robots.txt` and `GET /sitemap.xml` (both allowed through middleware without a session and limited to `/`, `/sign-in`, `/sign-up`).

---

## Testing & Verification

Testing is split into three layers:

| Layer | Tool | Location | Command |
| --- | --- | --- | --- |
| Unit tests | Vitest | `tests/unit/` | `pnpm test:unit` |
| Integration tests | Vitest + real PostgreSQL test schema | `tests/integration/` | `pnpm test:integration` |
| UI behavior tests | React Testing Library + Vitest (jsdom) | `tests/unit/*.test.tsx` | `pnpm test:unit` |
| All Vitest tests | Vitest | `tests/` | `pnpm test` |
| End-to-end tests | Playwright (Chromium) | `e2e/` | `pnpm test:e2e` |

### What is covered

- **Posts:** authenticated creation, author-only deletion (non-authors receive `404`), cursor pagination, metadata cleanup.
- **Likes:** duplicate likes prevented at API and database level, optimistic UI blocked while a request is in flight, single notification created, aggregated like metadata without leaking full user rows.
- **Follows:** relationship is created once, duplicates are idempotent, self-follow is rejected by API and DB check constraint.
- **Comments:** blank and >1000-character comments rejected; only the comment author can delete; owner check enforced.
- **Access control:** guests can browse `/feed`, `/search`, `/post/:id`, and `/user/:id` read-only while private/deleted/draft/moderated content stays hidden, and mutation endpoints return `401`; unauthenticated visits to `/settings`, `/creator`, `/messages`, `/saved`, `/admin`, and `/user/:id/followers|following` redirect to `/sign-in`; public crawler routes (`robots.txt`/`sitemap.xml`) stay accessible; private accounts are enforced across feed/search/detail/comments/likes/follows/saves/collections/stories/views/messaging and profile lists; bidirectional blocks enforced; `/api/users/get` and notification endpoints do not leak private data or other users' private fields; invalid profile/media payloads return `400`.
- **Uploads:** non-image files, empty files, and files over 4 MB are rejected; unauthenticated uploads return `401`; spoofed file contents are rejected + valid image uploads call the Blob upload flow; upload hardening covers re-encoding/metadata stripping/oversize dimensions.
- **Notifications:** correct recipient receives `LIKE`, `COMMENT`, `FOLLOW`, `MENTION`, and `MESSAGE` notifications; duplicate active notifications are suppressed; unlike/re-like removes and recreates notifications; mark-all-read clears unread state.
- **UI behavior (RTL):** `ImageUploadButton` rejects invalid files before upload; `InteractionButtons` updates optimistically and blocks duplicate in-flight clicks.
- **Cursor/validation helpers:** unit tests for cursor encoding/decoding, limit clamping, hashtag/mention extraction, trusted media host validation, request validation, and image validation/magic bytes.
- **Middleware helpers:** unauthenticated redirects from private app routes, guest read-only public route allow-list (`/feed`, `/search`, `/post/:id`, `/user/:id`), crawler route allow-list, API pass-through, and same-origin CSRF rejection.
- **Guest access:** integration tests verify guests can read public feed/post detail/comments/search while private content stays hidden and mutations (`POST /api/posts/create`, like, comment, following feed) return `401`; E2E checks that `/feed` loads the guest banner without redirecting.
- **Feed enhancements:** Following tab isolation, interest-based For You ranking/suggestion flag, saved-post save/unsave/list flow, trending hashtags, and feed E2E checks for tabs, save/share, and trending topics.
- **Social interactions:** mention extraction/notifications, verification state in search results, direct-message unread/read-state flow, message notification updates/read-clearing, 24-hour story expiry + ownership, bookmarks collections CRUD/ownership, and follow suggestion exclusion rules.
- **Creator experience:** rich media validation (≤4), draft visibility isolation, scheduled post validation/publish flow, pin ownership + single-pin rule, deduplicated post/profile view tracking, private-profile view gating, and creator analytics response shape/growth data.
- **Safety & moderation:** report uniqueness/self-report rejection/self-block prevention, block filtering of feeds/suggestions/messages, unlike/re-like notification lifecycle, moderated content filtering, soft-deletion of posts/accounts, DB content-length constraints, and private profile setting persistence.
- **Admin dashboard APIs:** non-admin rejection (`403`), stats/reports/users listing, post/comment moderation changes, report status updates, user verification/role/soft-delete/restore, and self-demotion protection.
- **Security:** rate-limit allow/block (`429` + `Retry-After`), post/comment creation rate limiting, same-origin CSRF middleware checks, spoofed-image content rejection + valid server upload, and data export excluding credentials/tokens.
- **Performance:** database query monitor shape/redaction checks, feed response uses aggregated `commentsCount`/like summaries without full like rows, post DTOs strip internal fields, and loading/error UX is implemented at route level.

### Run locally

Integration tests talk to a PostgreSQL database using `POSTGRES_URL` and clean up their own test users/rows. Use a local database or a separate Neon branch rather than production data.

```bash
# 1. Ensure .env exists with POSTGRES_URL, BETTER_AUTH_SECRET,
#    BETTER_AUTH_URL, BLOB_READ_WRITE_TOKEN
pnpm db:migrate

# 2. Unit + UI tests (no database required)
pnpm test:unit

# 3. Integration tests (uses POSTGRES_URL and cleans up its own rows)
pnpm test:integration

# 4. All Vitest tests / watch mode
pnpm test
pnpm test:watch

# 5. End-to-end tests (needs a supported desktop OS for Chromium)
pnpm test:e2e:install
pnpm test:e2e

# Optional: run Playwright against an already running server / deployment
# E2E_BASE_URL=https://nuvtra.vercel.app pnpm test:e2e
```

The Playwright config starts `pnpm dev` automatically on `http://localhost:3000` when `E2E_BASE_URL` is not set. The tests create uniquely named accounts with `e2e_*` handles (the server stores handle-derived synthetic internal emails) and clean up `e2e_*` users in `afterAll` via `POSTGRES_URL`. Playwright's Chromium binary is not available on Android/Termux; run E2E tests on a standard desktop/CI environment (or via the included GitHub Actions workflow).

### Static checks

```bash
pnpm typecheck      # TypeScript strict check (tsc --noEmit)
pnpm lint           # ESLint CLI directly (eslint .)
pnpm lint:fix       # ESLint with --fix
pnpm check          # runs lint and typecheck as independent steps
pnpm format:check   # Prettier check
pnpm build          # production build verification
```

`lint` and `typecheck` are separate scripts so each can run independently in CI; `check` simply runs both. Linting uses the ESLint CLI directly instead of `next lint`, which is deprecated in newer Next.js releases.

### Performance notes

- **Profile caching:** public profile identity and follower/following counts (`src/server/profiles.ts`) are cached for 60 seconds with `unstable_cache`/tag `profiles`, and mutations call `revalidateTag("profiles")`. Profile posts and follow lists are fetched separately with cursor pagination.
- **Image delivery:** `next.config.js` enables AVIF/WebP and a 31-day minimum cache TTL; post grids, avatars, story images and previews pass responsive `sizes`/quality; Radix avatar images load lazily with async decoding.
- **Feed efficiency:** the feed page uses the Better Auth session instead of fetching `/api/users/get` on mount; feed/search/saved/collection APIs return `commentsCount` via one grouped count query instead of embedding every comment; per-post view tracking runs on post detail only to avoid N+1 requests while scrolling.
- **DB monitoring:** Drizzle logs normalized query shapes into an in-memory ring buffer (parameters are never stored; string literals are masked). View metrics in `/admin` or `GET /api/admin/db-monitor`; set `DB_MONITOR_LOG=true` for structured console logs.
- **Resilience UX:** route-level `loading.tsx` skeletons and global/profile/post `error.tsx` boundaries handle slow or failed renders.
- **Search & scheduled publishing indexes:** migration `0011` enables `pg_trgm` GIN indexes for username/name/bio/post content and GIN on hashtags, plus a partial index for due scheduled posts; `publishDueScheduledPosts` performs a guarded check before updating due rows.
- **Profile pagination:** profile posts load pinned-first with cursor pagination (`/api/users/posts`) and follower/following modals paginate via `/api/users/follows` instead of loading entire lists.

### Security notes

- **Rate limiting:** stored atomically in `nuvtra_rate_limit` with periodic cleanup of expired buckets; failures fail closed (`503`), and limits return `429` with `Retry-After`. Client IPs are read from platform-trusted headers (`x-real-ip` / `x-vercel-forwarded-for`, falling back to the right-most forwarded hop). Scopes: sign-in `20 / 15 min` per IP+handle plus `60 / 15 min` per IP; registration `10 / hour` per IP+handle plus `20 / hour` per IP; post create `20 / hour` and post update/delete `60 / 10 min` per user; comments `30 / 10 min`; uploads `60 / hour`; messages `60 / 10 min`; likes `120 / 10 min`; follows `60 / 10 min`; blocks `60 / 10 min`; reports `10 / hour`; post/profile views `300 / 10 min` per user.
- **CSRF:** middleware rejects mutating `/api/*` requests with a mismatched `Origin` or `Sec-Fetch-Site: cross-site`; Better Auth also validates trusted origins.
- **Authorization:** every mutation route derives identity from the Better Auth session and verifies resource ownership; admin routes additionally require `role = 'admin'`. Guest read endpoints serve only public published/visible content, while profile/collection/messages/saved/notifications/creator/settings/admin routes and all mutations require auth; public API responses use explicit column allow-lists (no emails/roles/notifications/drafts of other users); post DTOs strip internal moderation/scheduling fields; private-account and bidirectional block visibility is enforced server-side on reads and mutations (including profile view tracking, profile posts/follow lists, and messaging); self-reports are rejected.
- **Accounts:** handles are normalized to lowercase, unique, immutable after sign-up, and validated server-side (`^[a-z0-9_.]{3,50}$`); Better Auth's `email` field is an internal synthetic `<hex-handle>@nuvtra.local` value and client updates to username/email/name through Better Auth hooks are blocked; display-name changes are throttled to once every 14 days; deleted accounts cannot create sessions and admins can restore them.
- **Tokens:** Better Auth JSON responses are sanitized through `/api/auth/[...all]` to strip top-level `token` and `session.token`; session cookies remain `HttpOnly` and data export excludes accounts/sessions/password hashes.
- **Uploads:** server validates file size, declared MIME type, and actual file signature, re-encodes images with `sharp` (max 8192×8192 / 40 MP input, max 2048px output, rotate, metadata stripping) before writing to Vercel Blob; client-side quick checks remain for UX only. Managed blobs are deleted on removal/account/post/story cleanup.
- **Headers & metadata:** private follow-list endpoints return `Cache-Control: private, no-store`; export returns `Cache-Control: no-store`; `/robots.txt` disallows everything except public entry/auth pages.

### Continuous integration & deployment gating

`.github/workflows/ci.yml` runs five jobs on push/PR:

1. **unit** — frozen install, ESLint, TypeScript, `pnpm test:unit`
2. **integration** — PostgreSQL 16 service, `pnpm db:migrate`, `pnpm test:integration`
3. **e2e** — PostgreSQL 16 service, migrate, install Chromium with dependencies, `pnpm test:e2e`
4. **build** — production `pnpm build` after unit + integration pass
5. **deploy** — only on `main` pushes and `needs: [unit, integration, e2e, build]`; calls the Vercel deploy hook secret `VERCEL_DEPLOY_HOOK_URL`

**Deployment blocking:** the Vercel project Ignore Build Step runs `node scripts/vercel-ignore-build.mjs`, which queries GitHub check-runs for the commit and ignores any deployment until `unit`, `integration`, `e2e`, and `build` all complete with `success`. The GitHub Actions `deploy` job only fires the deploy hook after all four required jobs pass, so failed critical tests never produce a production deployment. The Vercel project has `GITHUB_TOKEN` (Production/Preview secret) configured for authenticated check-run reads and `VERCEL_DEPLOY_HOOK_URL` is stored as a GitHub Actions repository secret.

### Manual smoke checklist (live deployment)

A quick smoke pass:

1. Sign up with a fresh handle, display name, password, country, and bio → redirected to `/feed`; sign out and sign back in with the handle (including different casing). Also open `/sign-in` in a private window and press **„Continuă ca vizitator”**: feed/post/profile/search should be readable, private accounts hidden, and like/comment/save/follow/post-click should prompt login; `/settings`, `/creator`, `/messages`, `/saved`, `/admin` should redirect to sign-in.
2. Create, edit, pin, and delete a post; delete/edit/pin buttons are absent for other users.
3. Upload valid images (up to 4) and confirm limit/preview/remove UX; upload an invalid/spoofed/oversized file and confirm an error message.
4. Like/unlike and save/unsave a post; refresh confirms persistence; duplicate API calls are idempotent.
5. Open a post, submit valid/invalid comments, delete own comment, verify cursor pagination.
6. Follow/unfollow a user; open follower/following modals and profile joined date; test a private profile as a non-follower.
7. Sign in as the recipient and confirm notifications for like, comment, follow, mention, and message; verify unread dots, sound after interaction, mark-read/mark-all-read, and 20s polling while visible.
8. Send a direct message from desktop floating panel and mobile `/messages`; verify emoji picker, unread badge, read state, and older-message cursor loading.
9. Search users/posts (debounced, paginated) and check trending topics/hashtag links; verify `/robots.txt` and `/sitemap.xml`.
10. Check Settings: read-only handle, display-name 14-day cooldown, country/bio/avatar, privacy toggle, export download, account delete + sign-in block.
11. Verify Creator Studio analytics/publish/pin/delete, admin moderation/users/DB monitor, responsive desktop/mobile navigation, and PWA manifest/service worker.

---

## Deployment

The production deployment runs on **Vercel Hobby** at [https://nuvtra.vercel.app](https://nuvtra.vercel.app).

### Deploy with the Vercel CLI

```bash
# 1. Authenticate once
pnpm dlx vercel login

# 2. Link this repo to the Vercel project
pnpm dlx vercel link --project nuvtra

# 3. Ensure env vars exist for Production/Preview/Development:
#    POSTGRES_URL, BETTER_AUTH_SECRET, BLOB_READ_WRITE_TOKEN, BETTER_AUTH_URL
#    Optional: NEXT_PUBLIC_SITE_URL, ALLOWED_MEDIA_HOSTS,
#    NEXT_PUBLIC_ANALYTICS_SRC, NEXT_PUBLIC_ANALYTICS_WEBSITE_ID, DB_MONITOR_LOG

# 4. Deploy to production
pnpm dlx vercel --prod
```

### Environment checklist on Vercel

- `POSTGRES_URL` — Neon/Vercel Postgres pooled connection string.
- `BETTER_AUTH_SECRET` — random secret ≥ 32 chars (mark as secret).
- `BETTER_AUTH_URL` — production URL, e.g. `https://nuvtra.vercel.app` (also used as the public site URL for crawler metadata).
- `NEXT_PUBLIC_SITE_URL` — optional public URL fallback for `robots.txt`/`sitemap.xml`.
- `BLOB_READ_WRITE_TOKEN` — added automatically by connecting a Blob store.
- `ALLOWED_MEDIA_HOSTS` — optional comma-separated extra media hostnames.
- `NEXT_PUBLIC_ANALYTICS_SRC` · `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` — optional analytics script (loads only when both set).
- `GITHUB_TOKEN` — Vercel secret used only by the Ignore Build Step gate to read CI check runs.
- GitHub Actions repository secret `VERCEL_DEPLOY_HOOK_URL` — triggered only by the gated `deploy` job.

---

## Known Limitations & Roadmap

- UI copy is in Romanian only.
- User verification is managed by admins in `/admin` (no self-service verification request workflow yet).
- Reports and blocks are API-only (no report/block buttons in the UI yet); drafts and scheduled posts can be created via the API only (no draft/scheduling composer UI yet), though Creator Studio can publish a draft/scheduled post immediately, pin, and delete posts.
- Stories have a 24-hour expiry filter and cleanup is lazy (expired rows are filtered at query time; no scheduled purge job).
- Direct messages and notifications use visibility-aware polling (8s open thread / 15s conversation list / 20s notifications, paused while hidden) rather than WebSockets/Realtime.
- Scheduled posts are published lazily when feed/search/detail/creator queries run via a guarded check backed by a partial index (a dedicated cron worker is still recommended for production schedules).
- Analytics count unique viewers per post/profile (not raw repeat impressions).
- Profile identity/count cache is time-based (60s) with tag invalidation on mutations; profile posts and follow lists are paginated.
- In-memory DB query monitor metrics are per server instance and reset on cold starts.
- Admin access is controlled by `users.role` (`user` / `admin`). The existing project owner account was promoted to admin; additional admins can be promoted from `/admin` or via SQL.
- Soft-deleted accounts revoke sessions and cannot sign in again; admins can restore them from `/admin`, though data-retention policies remain manual.
- Accounts have no user-facing email: login is by permanent handle, and Better Auth's required email column holds an internal synthetic value. Email verification, password reset, and OAuth providers are not implemented yet.
- Image uploads are limited to 4 MB and JPEG/PNG/GIF/WebP (max 8192×8192 / 40 MP input, resized to max 2048px output); video/audio uploads are not supported.
- Notifications are in-app only with a local Web Audio sound cue (no email/push delivery).
- Search uses case-insensitive `ILIKE` queries (with `pg_trgm`/GIN indexes); not full-text search.
- Posts and accounts use soft deletion (`deleted_at`); admin restoration for posts is via moderation status, while account restoration is available in `/admin`.
- The PWA service worker caches static assets and provides offline fallbacks for navigations/assets only; API data is not cached for offline use, and the worker is unregistered in development.
- Automated tests cover API/UI/E2E critical flows but not full branch coverage; visual/responsive/browser-only behavior still needs manual/Playwright verification.

---

## License

This project is open source and available under the [MIT License](./LICENSE).

You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided the copyright and permission notice are included. See [`LICENSE`](./LICENSE) for details.

Copyright © 2026 Stefan Nasturas.

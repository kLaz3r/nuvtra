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
- [Screenshots](#screenshots)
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

**NUVTRA** is a self-contained social network application. Users can create an account with email and password, publish text and image posts, like and comment on posts, follow other users, receive in-app notifications, search for people and posts, and customize their profile with an avatar, bio, and location.

The application is designed to run entirely on **Vercel's Hobby tier**:

- **Authentication** is self-hosted with [Better Auth](https://www.better-auth.com) and stored in the same PostgreSQL database — no third-party auth provider, external domain, or paid service is required.
- **Media uploads** are handled by **Vercel Blob** directly from the client using short-lived upload tokens issued by an authenticated Next.js route handler.
- **Database** runs on any PostgreSQL provider (currently Neon), accessed through Drizzle ORM.
- **UI copy** is currently in Romanian.

---

## Screenshots

### Sign in

![NUVTRA sign-in page](./docs/screenshots/sign-in.png)

### Create account

![NUVTRA sign-up page](./docs/screenshots/sign-up.png)

> The live application also includes the authenticated feed, post detail/comments, user profiles, notifications, search, and settings pages.

---

## Features

- **Email & password authentication** — sign up, sign in, sign out, persistent sessions (Better Auth + secure HTTP-only cookies).
- **Feed** — **Pentru tine** and **Urmărești** tabs; interest-ranked “For You” posts based on hashtags from liked, saved, and followed posts; cursor-based infinite scroll pagination (`(timestamp, id)` cursor) without loading every post into memory.
- **Trending topics** — hashtag extraction on posts, `#hashtag` trending sidebar with counts, and hashtag search links.
- **Saved posts** — save/unsave posts, `/saved` page with cursor-paginated saved posts, and navbar shortcut.
- **Share** — native Web Share API when available, otherwise copy post link to clipboard with feedback.
- **Direct messages** — 1:1 conversations with unread counts, read-state tracking, visibility-aware polling and cursor-loaded message history.
- **Stories** — image/caption stories that expire automatically after 24 hours, viewer modal, and author-only deletion.
- **Collections** — saved posts can be organized into named collections with ownership checks and paginated collection views.
- **Mentions & hashtags** — `@username` mentions create notifications and link to profiles; `#hashtags` link to search and power trending topics.
- **Verification** — `verified` flag on users with a verified badge across posts, profiles, search, messages and suggestions (managed server-side, not self-editable).
- **Follow suggestions** — recommended accounts ranked by mutual connections and follower count, excluding self and already-followed users.
- **Creator Studio** — `/creator` dashboard with totals, 14-day audience growth charts, per-post analytics (unique views, likes, comments, bookmarks) and post management actions.
- **Pinned posts** — authors can pin one post at a time with server-side ownership checks; pinned posts are badged and sorted first on profiles.
- **Rich media posts** — up to 4 images per post in a responsive gallery, stored in `media_urls` with validation.
- **Drafts & scheduled posts** — save drafts or schedule future posts; drafts stay hidden from feeds/search/other users until published; due scheduled posts are published lazily when feeds/queries run.
- **Post & profile view tracking** — deduplicated per viewer with `post_view` and `profile_view` tables powering creator analytics.
- **Safety & moderation** — report and block tables/APIs, `moderation_status` on posts/comments with visibility filtering, soft deletion for posts and accounts, database content-length constraints, block and private-account gating enforced in API routes (feeds, search, post detail, comments, likes, follows, saves, collections, stories, views and messaging), explicit public-user DTOs, Zod request validation, and private-profile toggle with content gating.
- **Notification lifecycle** — unliking/unfollowing removes the corresponding notification so a later re-like/re-follow creates a fresh notification while partial unique indexes still prevent duplicates during an active relationship.
- **Admin Dashboard** — role-protected `/admin` dashboard with platform stats, report queue actions (review/dismiss/hide/restore content), user management (verify/unverify, promote/demote, soft-delete/restore), DB query monitor, and navbar shortcut for admins.
- **Security hardening** — database-backed rate limiting for sign-in/sign-up/comments/post creation/uploads, same-origin CSRF checks on mutating API requests, magic-byte image validation on server-side uploads, server-side authorization audit, session-token stripping from auth API responses, and account data export + deletion controls in Settings.
- **Performance & monitoring** — 60s cached public profile identity/counts with tag invalidation on mutations (`unstable_cache` + `revalidateTag`), paginated profile posts and follower/following lists, optimized Next.js image delivery (AVIF/WebP, long cache TTL, responsive `sizes`, lazy avatars), aggregated like counts/liked-by-viewer and comment counts instead of loading all like or comment rows, guarded indexed scheduled-post publishing, trigram/GIN indexes for search and hashtags, visibility-aware polling instead of SSE, admin database query monitor (normalized query shapes, no params), and loading skeletons + error boundaries across routes.
- **Posts** — create, edit, and soft-delete multi-image posts (up to 4 images); server-side ownership checks on mutations.
- **Interactions** — optimistic like/unlike with pending-state guards and database-level duplicate prevention; add comments with validation.
- **Comments** — paginated loading, deletion by author, server-side length/ownership validation.
- **Following** — follow/unfollow with unique relationship constraints, self-follow prevention (API + DB check constraint), and indexed relationship columns.
- **Notifications** — in-app notifications for likes, comments, and new followers with partial unique indexes to prevent duplicates, ownership-checked read state, and mark-all-read.
- **Profiles** — username, bio, location, avatar upload, joined date, and current-user profile edit shortcut.
- **Search** — debounced client search (350 ms), SQL `ILIKE` queries with escaped wildcards, and cursor pagination for users and posts.
- **Uploads** — server-side authenticated uploads to Vercel Blob with MIME allow-list, 4 MB limit, and **magic-byte content detection** (JPEG/PNG/GIF/WebP) so spoofed files are rejected.
- **Responsive dark UI** — Tailwind CSS, shadcn/Radix components, light/dark theme toggle.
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

    B->>N: POST /api/auth/sign-in/email
    N->>A: verify email + password hash
    A->>D: load user/account, create session
    D-->>A: session record
    A-->>B: Set-Cookie (HTTP-only session token)
    B->>N: GET /feed (cookie)
    N->>A: auth.api.getSession(headers)
    A->>D: validate session token
    N-->>B: authenticated page
```

### Data model

Core tables are prefixed with `nuvtra_`:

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
        varchar username UK
        varchar email UK
        boolean email_verified
        boolean verified
        boolean is_private
        varchar role
        varchar avatar
        text bio
        varchar location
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
        notification_type type
        text message
        varchar user_id FK
        varchar created_by_id FK
        uuid post_id FK
        boolean is_read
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
| Authentication | Better Auth (email + password, DB-backed sessions) |
| File storage | Vercel Blob (`@vercel/blob`) |
| Validation / env | Zod, `@t3-oss/env-nextjs` |
| Deployment | Vercel (Hobby tier) |
| Linting / formatting | ESLint, Prettier |

---

## Project Structure

```text
.
├── .github/workflows/ci.yml      # unit · integration · e2e · build · gated deploy
├── drizzle/
│   ├── 0000_init.sql             # Idempotent base schema (fresh + pre-auth upgrade)
│   ├── 0001_db_hardening.sql     # Constraints and indexes
│   ├── 0002_feed_features.sql    # Hashtags, saved posts
│   ├── 0003_social_interactions.sql # Messages, stories, collections, mentions, verification
│   ├── 0004_creator_experience.sql  # Analytics views, pinned/media/status/scheduled posts
│   ├── 0005_safety_moderation.sql   # Reports, blocks, moderation, soft delete, privacy, checks
│   ├── 0006_admin_role.sql       # user/admin role + check constraint
│   ├── 0007_rate_limits.sql      # Database-backed rate limit buckets
│   └── meta/                     # Drizzle migration metadata
├── docs/screenshots/             # README screenshots
├── e2e/app.spec.ts               # Playwright end-to-end tests
├── scripts/vercel-ignore-build.mjs # Deployment gate based on required CI checks
├── tests/
│   ├── setup.ts                  # Env loading + jest-dom setup
│   ├── unit/                     # Vitest, RTL and helper unit tests
│   └── integration/              # Route handler + PostgreSQL integration tests
├── vitest.config.ts
├── playwright.config.ts
├── public/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── admin/            # Overview, moderation, reports, users, db-monitor
│   │   │   ├── auth/[...all]/    # Better Auth handler + rate limit + token sanitization
│   │   │   ├── blocks/           # Block list / block / unblock
│   │   │   ├── collections/      # Collections CRUD + posts
│   │   │   ├── comments/         # Create / delete / paginated list
│   │   │   ├── creator/          # Creator analytics
│   │   │   ├── follow/           # Follow / unfollow / check / suggestions
│   │   │   ├── followers/ · following/ # Follower/following lists (auth)
│   │   │   ├── like/             # Like / unlike
│   │   │   ├── messages/         # Send / thread / conversations
│   │   │   ├── notifications/    # List / mark one / mark all read
│   │   │   ├── posts/            # Create, update, delete, feed, detail, pin, publish, save, saved, trending, view
│   │   │   ├── profile/          # Profile view tracking
│   │   │   ├── reports/          # Report content/users
│   │   │   ├── search/           # Users / posts search
│   │   │   ├── stories/          # 24h stories list/create/delete
│   │   │   ├── upload/           # Server-side validated upload to Vercel Blob
│   │   │   └── users/            # Get, update, soft-delete, export
│   │   ├── admin/ · creator/ · messages/ · saved/ · feed/ · post/[post-id]/ · user/[user-id]/ · search/ · settings/ · sign-in/ · sign-up/
│   │   ├── loading.tsx · error.tsx # Skeleton + error boundary UX
│   │   └── layout.tsx
│   ├── components/               # UI + feature components (Post, PostActions, StoriesBar, Admin…)
│   ├── lib/
│   │   ├── auth-client.ts        # Better Auth React client
│   │   ├── cursor.ts · hashtags.ts · mentions.ts · upload.ts · db-errors.ts
│   │   └── utils.ts
│   ├── server/
│   │   ├── auth.ts               # Better Auth server instance
│   │   ├── session.ts · admin.ts · blocks.ts · mentions.ts · rate-limit.ts
│   │   ├── profiles.ts           # Cached public profiles
│   │   ├── post-stats.ts         # Aggregated comment counts
│   │   ├── publish-scheduled.ts  # Lazy scheduled post publishing
│   │   └── db/
│   │       ├── index.ts · monitor.ts · schema.ts
│   ├── env.js
│   └── middleware.ts             # Auth redirects + same-origin CSRF guard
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

Validated in [`src/env.js`](./src/env.js).

| Variable | Required | Description |
| --- | --- | --- |
| `POSTGRES_URL` | Yes | PostgreSQL connection string (pooled Neon/Vercel Postgres URL is fine). |
| `BETTER_AUTH_SECRET` | Yes | Secret used to sign Better Auth tokens/cookies. At least 32 characters. Generate with `openssl rand -base64 32`. |
| `BLOB_READ_WRITE_TOKEN` | Yes | Vercel Blob read/write token. Added automatically when a Blob store is connected to the Vercel project. |
| `ALLOWED_MEDIA_HOSTS` | No | Comma-separated extra hostnames allowed for media URLs (Vercel Blob, GitHub are allowed by default). |
| `NEXT_PUBLIC_ANALYTICS_SRC` · `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` | No | Optional analytics script URL and site ID. No analytics script is loaded unless both are set. |
| `BETTER_AUTH_URL` | No (recommended) | Public base URL used by Better Auth (e.g. `http://localhost:3000`, `https://nuvtra.vercel.app`). When omitted, falls back to `VERCEL_URL` or localhost. |
| `NODE_ENV` | No | `development`, `test`, or `production` (defaults to `development`). |
| `DB_MONITOR_LOG` | No | Set to `true` to emit structured normalized DB query logs (no parameters). |

Neon/Vercel Postgres integrations also provide aliases such as `DATABASE_URL`, `PGHOST`, `PGUSER`, etc. The app reads `POSTGRES_URL` directly; these additional variables can remain in the environment.

---

## Database Setup

- Schema lives in [`src/server/db/schema.ts`](./src/server/db/schema.ts) and uses the `nuvtra_` table prefix.
- Drizzle config: [`drizzle.config.ts`](./drizzle.config.ts) (filters to `nuvtra_*`).
- Migrations: [`drizzle/`](./drizzle) — apply with `pnpm db:migrate`.
- Integrity and performance constraints added in `drizzle/0001_db_hardening.sql`:
  - Unique `(user_id, post_id)` on likes and unique `(follower_id, following_id)` on follows.
  - Check constraint preventing self-follows (`follower_id <> following_id`).
  - Partial unique indexes preventing duplicate LIKE and FOLLOW notifications.
  - B-tree indexes for post author/timestamp/cursor (`(timestamp, id)`), comment post/timestamp/cursor, like/follow lookup columns, notification recipient/unread state, and session user IDs.
  - Database length/limit checks: post content 1–5000 chars + max 4 media items, comment 1–1000, message 1–2000, collection name 1–100, story caption ≤300, user username/email/bio/location limits, report reason/details limits; unique report per reporter/target, unique blocks, no self-blocks.
  - Moderation status enum on posts/comments (`visible`/`pending`/`hidden`/`removed`), soft-delete timestamps for posts/accounts, and `users.is_private`.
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
   - The route restricts uploads to `image/jpeg`, `image/png`, `image/webp`, `image/gif`, max 4 MB, checks magic bytes, then re-encodes with `sharp` (rotates, limits to 2048px and 40 MP, strips EXIF/GPS metadata) before writing to Vercel Blob.
   - Media URLs in posts/stories/avatars are restricted to the app's Vercel Blob host (plus configured `ALLOWED_MEDIA_HOSTS`), and managed blobs are deleted when media is removed, posts/stories are deleted, or avatars/accounts are replaced/deleted.

> For local testing without a Blob store, the rest of the app works, but image uploads will fail because `BLOB_READ_WRITE_TOKEN` is required by env validation.

---

## Demo Workflow

A quick end-to-end walkthrough of the live application:

1. **Create an account** — go to `/sign-up`, enter username, email, password (min. 8 characters), optional location/bio, and submit.
2. **Explore the feed** — you land on `/feed`; create a text post or attach an image via **„Încarcă poza”**.
3. **Interact** — like a post (optimistic UI, duplicate-safe), open a post to add/delete comments, edit or delete your own posts, and check notifications in the navbar bell.
4. **Follow users** — open a user profile from a post author or search results and press **„Urmărește”**.
5. **Search** — use the navbar search to find users and posts.
6. **Customize your profile** — open `/settings` from your avatar, update username/bio/location, upload a new avatar, and save.
7. **Sign out** — use the logout icon in the navbar; you will be returned to `/sign-in`.

---

## API Overview

All mutating routes authenticate the request server-side via Better Auth session cookies.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET/POST` | `/api/auth/[...all]` | Better Auth endpoints (sign-up, sign-in, sign-out, session) |
| `POST` | `/api/upload` | Authenticated multipart image upload; validates MIME, size ≤ 4 MB and magic bytes before server-side Vercel Blob `put` |
| `POST` | `/api/users/get` | Fetch user profile + relations (authenticated) |
| `POST` | `/api/users/update` | Update current user's profile |
| `POST` | `/api/posts/create` | Create post; accepts `mediaUrls` (≤4), `status` (`published`/`draft`/`scheduled`) and `scheduledAt` |
| `POST` | `/api/posts/publish` | Publish own draft/scheduled post now |
| `POST` | `/api/posts/pin` | Toggle pin on own post (only one pinned per author) |
| `POST` | `/api/posts/view` | Record deduplicated post view (skips self-views) |
| `POST` | `/api/profile/view` | Record deduplicated profile view (skips self) |
| `GET` | `/api/creator/analytics` | Creator totals, per-post metrics and 14-day audience growth |
| `POST` | `/api/posts/update` | Edit own post content (ownership enforced) |
| `POST` | `/api/posts/delete` | Soft-delete own post (sets `deleted_at`, excluded from feeds/search/profiles) |
| `GET` | `/api/posts/get` | Cursor-paginated feed: `?tab=for-you\|following&limit=10&cursor=...` → `{ posts, nextCursor }` |
| `GET` | `/api/posts/saved` | Cursor-paginated saved posts for current user |
| `POST` | `/api/posts/save` · `/api/posts/unsave` | Save or unsave a post (unique per user/post) |
| `GET` | `/api/posts/trending` | Top hashtags from the last 30 days with post counts |
| `POST` | `/api/messages/send` | Send a direct message |
| `GET` | `/api/messages/get` | Cursor-paginated thread with a user; marks incoming messages read |
| `GET` | `/api/messages/conversations` | Recent conversations with last message and unread count |
| `GET` | `/api/users/posts` | Cursor-paginated visible posts for a profile (respects private/block rules) |
| `GET` | `/api/stories` | List active (non-expired) stories |
| `POST` | `/api/stories` | Create a 24h story |
| `POST` | `/api/stories/delete` | Delete own story |
| `GET/POST` | `/api/collections` | List collections with item counts / create a collection |
| `POST` | `/api/collections/add` · `/api/collections/remove` · `/api/collections/delete` | Manage collection items/collections |
| `GET` | `/api/collections/posts` | Cursor-paginated posts inside an owned collection |
| `GET` | `/api/follow/suggestions` | Follow suggestions ranked by mutual follows and followers |
| `POST` | `/api/reports` | Report a post, comment, or user (unique per reporter/target) |
| `GET/POST` | `/api/blocks` | List blocks / block or unblock a user |
| `POST` | `/api/users/delete` | Soft-delete current account and revoke sessions |
| `GET` | `/api/users/export` | Download JSON export of own profile/content (no credentials/tokens) |
| `GET` | `/api/admin/overview` | Admin stats, reports queue and users list (admin only) |
| `POST` | `/api/admin/moderate` | Set moderation status on a post/comment (admin only) |
| `POST` | `/api/admin/reports/update` | Review/dismiss/reopen a report (admin only) |
| `POST` | `/api/admin/users/update` | Verify, change role, soft-delete/restore a user (admin only) |
| `GET` | `/api/admin/db-monitor` | In-memory DB query monitor metrics (admin only) |
| `GET` | `/api/posts/get/[post-id]` | Post detail with author, likes, and first 20 comments + `commentsNextCursor` |
| `POST` | `/api/comments/create` | Comment on a post (trimmed, 1–1000 chars) |
| `POST` | `/api/comments/delete` | Delete own comment |
| `GET` | `/api/comments/get` | Cursor-paginated comments for a post (`?postId=...&limit=...&cursor=...`) |
| `POST` | `/api/like/create` · `/api/like/delete` | Like / unlike a post |
| `POST` | `/api/follow/create` · `/api/follow/delete` | Follow / unfollow a user |
| `GET` | `/api/follow/check` | Check whether current user follows a user |
| `POST` | `/api/notifications/get` · `/api/notifications/mark-read` · `/api/notifications/mark-all-read` | List unread notifications / mark one or all read |
| `GET` | `/api/search/users` · `/api/search/posts` | Search users/posts with `ILIKE` and cursor pagination → `{ users/posts, nextCursor }` |
| `GET/POST` | `/api/followers/get` · `/api/following/get` | Authenticated follower/following lists (private cache headers) |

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

- **Posts:** authenticated creation, author-only deletion (non-authors receive `404`), cursor pagination.
- **Likes:** duplicate likes prevented at API and database level, optimistic UI blocked while a request is in flight, single notification created.
- **Follows:** relationship is created once, duplicates are idempotent, self-follow is rejected by API and DB check constraint.
- **Comments:** blank and >1000-character comments rejected; only the comment author can delete; owner check enforced.
- **Access control:** unauthenticated visits to `/feed` are redirected to `/sign-in`; API routes return `401` and pages are protected by middleware.
- **Uploads:** non-image files, empty files, and files over 4 MB are rejected; unauthenticated upload token requests return `401`; valid image uploads call the Blob upload flow.
- **Notifications:** correct recipient receives `LIKE`, `COMMENT`, and `FOLLOW` notifications; duplicate notifications are suppressed; mark-all-read clears unread state.
- **UI behavior (RTL):** `ImageUploadButton` rejects invalid files before upload; `InteractionButtons` updates optimistically and blocks duplicate in-flight clicks.
- **Cursor/validation helpers:** unit tests for cursor encoding/decoding, limit clamping, hashtag extraction, and image validation.
- **Feed enhancements:** Following tab isolation, interest-based For You ranking/suggestion flag, saved-post save/unsave/list flow, trending hashtags, and feed E2E checks for tabs, save/share, and trending topics.
- **Social interactions:** mention extraction/notifications, verification state in search results, direct-message unread/read-state flow, 24-hour story expiry + ownership, bookmarks collections CRUD/ownership, and follow suggestion exclusion rules.
- **Creator experience:** rich media validation (≤4), draft visibility isolation, scheduled post validation/publish flow, pin ownership + single-pin rule, deduplicated post/profile view tracking and creator analytics response shape/growth data.
- **Safety & moderation:** report uniqueness/self-block prevention, block filtering of feeds/suggestions/messages, unlike/re-like notification lifecycle, moderated content filtering, soft-deletion of posts/accounts, DB content-length constraints, and private profile setting persistence.
- **Admin dashboard APIs:** non-admin rejection (`403`), stats/reports/users listing, post/comment moderation changes, report status updates, user verification/role/soft-delete/restore, and self-demotion protection.
- **Security:** rate-limit allow/block (`429` + `Retry-After`), post/comment creation rate limiting, same-origin CSRF middleware checks, spoofed-image content rejection + valid server upload, and data export excluding credentials/tokens.
- **Performance:** database query monitor shape/redaction checks, feed response uses aggregated `commentsCount`, and loading/error UX is implemented at route level.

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

The Playwright config starts `pnpm dev` automatically on `http://localhost:3000` when `E2E_BASE_URL` is not set. The tests create uniquely named users (`e2e_*@example.com`) and delete them in `afterAll` via `POSTGRES_URL`. Playwright's Chromium binary is not available on Android/Termux; run E2E tests on a standard desktop/CI environment (or via the included GitHub Actions workflow).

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

### Security notes

- **Rate limiting:** login (`20 / 15 min` per IP+handle plus `60 / 15 min` per IP), registration (`10 / hour` per IP+handle plus `20 / hour` per IP), post creation/update/delete, comment creation, uploads, messages, likes, follows, blocks, reports, and view tracking, stored atomically in `nuvtra_rate_limit` with periodic cleanup of expired buckets. Client IPs are read from platform-trusted headers (`x-real-ip` / `x-vercel-forwarded-for`, falling back to the right-most forwarded hop). Limiter failures fail closed (`503`).
- **CSRF:** middleware rejects mutating `/api/*` requests with a mismatched `Origin` or `Sec-Fetch-Site: cross-site`; Better Auth also validates trusted origins.
- **Authorization:** every mutation route derives identity from the Better Auth session and verifies resource ownership; admin routes additionally require `role = 'admin'`. Search endpoints require authentication, public API responses use explicit column allow-lists (no emails/roles/notifications/drafts of other users), and private-account/block visibility is enforced server-side on reads and mutations.
- **Tokens:** Better Auth JSON responses are sanitized through `/api/auth/[...all]` to strip top-level `token` and `session.token`; session cookies remain `HttpOnly` and data export excludes accounts/sessions/password hashes.
- **Uploads:** server validates file size, declared MIME type, and actual file signature, re-encodes images with `sharp` (dimension/pixel limits, metadata stripping) before writing to Vercel Blob; client-side quick checks remain for UX only.

### Continuous integration & deployment gating

`.github/workflows/ci.yml` runs five jobs on push/PR:

1. **unit** — frozen install, ESLint, TypeScript, `pnpm test:unit`
2. **integration** — PostgreSQL 16 service, `pnpm db:migrate`, `pnpm test:integration`
3. **e2e** — PostgreSQL 16 service, migrate, install Chromium with dependencies, `pnpm test:e2e`
4. **build** — production `pnpm build` after unit + integration pass
5. **deploy** — only on `main` pushes and `needs: [unit, integration, e2e, build]`; calls the Vercel deploy hook secret `VERCEL_DEPLOY_HOOK_URL`

**Deployment blocking:** the Vercel project Ignore Build Step runs `node scripts/vercel-ignore-build.mjs`, which queries GitHub check-runs for the commit and ignores any deployment until `unit`, `integration`, `e2e`, and `build` all complete with `success`. The GitHub Actions `deploy` job only fires the deploy hook after all four required jobs pass, so failed critical tests never produce a production deployment. The Vercel project has `GITHUB_TOKEN` (Production/Preview secret) configured for authenticated check-run reads and `VERCEL_DEPLOY_HOOK_URL` is stored as a GitHub Actions repository secret.

### Manual smoke checklist (live deployment)

1. Sign up with a fresh email/username → redirected to `/feed`.
2. Create, edit, and delete a post; delete button is absent for other users.
3. Upload a valid image; upload an invalid file and confirm an error message.
4. Like/unlike a post; refresh confirms persistence; duplicate API calls are idempotent.
5. Open a post, submit valid/invalid comments, delete own comment.
6. Follow/unfollow a user; check followers/following and profile joined date.
7. Sign in as the post author and confirm notifications for like, comment, and follow; mark all read.
8. Search for users/posts (debounced, paginated) and verify results.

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

# 4. Deploy to production
pnpm dlx vercel --prod
```

### Environment checklist on Vercel

- `POSTGRES_URL` — Neon/Vercel Postgres pooled connection string.
- `BETTER_AUTH_SECRET` — random secret ≥ 32 chars (mark as secret).
- `BETTER_AUTH_URL` — production URL, e.g. `https://nuvtra.vercel.app`.
- `BLOB_READ_WRITE_TOKEN` — added automatically by connecting a Blob store.
- `GITHUB_TOKEN` — Vercel secret used only by the Ignore Build Step gate to read CI check runs.
- GitHub Actions repository secret `VERCEL_DEPLOY_HOOK_URL` — triggered only by the gated `deploy` job.

---

## Known Limitations & Roadmap

- UI copy is in Romanian only.
- User verification is managed by admins in `/admin` (no self-service verification request workflow yet).
- Stories have a 24-hour expiry filter and cleanup is lazy (expired rows are filtered at query time; no scheduled purge job).
- Direct messages and notifications use visibility-aware polling (8s / 20s, paused while hidden) rather than WebSockets/Realtime.
- Scheduled posts are published lazily when feed/search/detail/creator queries run via a guarded check backed by a partial index (a dedicated cron worker is still recommended for production schedules).
- Analytics count unique viewers per post/profile (not raw repeat impressions).
- Profile identity/count cache is time-based (60s) with tag invalidation on mutations; profile posts and follow lists are paginated.
- In-memory DB query monitor metrics are per server instance and reset on cold starts.
- Admin access is controlled by `users.role` (`user` / `admin`). The existing project owner account was promoted to admin; additional admins can be promoted from `/admin` or via SQL.
- Soft-deleted accounts revoke sessions and cannot sign in again; admins can restore them from `/admin`, though data-retention policies remain manual.
- Email verification, password reset, and OAuth providers are not implemented yet.
- Image uploads are limited to 4 MB and JPEG/PNG/GIF/WebP; video/audio uploads are not supported.
- Notifications are in-app only (no email/push delivery).
- Search uses case-insensitive `ILIKE` queries; not full-text search.
- Posts and accounts use soft deletion (`deleted_at`); admin restoration for posts is via moderation status, while account restoration is available in `/admin`.
- Automated tests cover API/UI/E2E critical flows but not full branch coverage.

---

## License

This project is open source and available under the [MIT License](./LICENSE).

You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided the copyright and permission notice are included. See [`LICENSE`](./LICENSE) for details.

Copyright © 2026 Stefan Nasturas.

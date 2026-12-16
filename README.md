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
- **Feed** — cursor-based infinite scroll pagination (`(timestamp, id)` cursor) without loading every post into memory.
- **Posts** — create, edit, and delete text/image posts; server-side ownership checks on mutations.
- **Interactions** — optimistic like/unlike with pending-state guards and database-level duplicate prevention; add comments with validation.
- **Comments** — paginated loading, deletion by author, server-side length/ownership validation.
- **Following** — follow/unfollow with unique relationship constraints, self-follow prevention (API + DB check constraint), and indexed relationship columns.
- **Notifications** — in-app notifications for likes, comments, and new followers with partial unique indexes to prevent duplicates, ownership-checked read state, and mark-all-read.
- **Profiles** — username, bio, location, avatar upload, joined date, and current-user profile edit shortcut.
- **Search** — debounced client search (350 ms), SQL `ILIKE` queries with escaped wildcards, and cursor pagination for users and posts.
- **Uploads** — authenticated Vercel Blob uploads restricted by MIME type, 4 MB size limit, and client/server error handling.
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
        UploadAPI["Upload token route<br/>/api/upload"]
        Logic["Feature APIs<br/>posts · comments · likes · follows · notifications"]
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
    UploadAPI -->|issues client upload tokens| Browser
    Browser -->|direct public upload| Blob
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

    nuvtra_user {
        varchar id PK
        varchar name
        varchar username UK
        varchar email UK
        boolean email_verified
        varchar image
        varchar avatar
        text bio
        varchar location
        timestamp created_at
        timestamp updated_at
    }
    nuvtra_post {
        uuid id PK
        text content
        varchar image_url
        varchar author_id FK
        timestamp timestamp
    }
    nuvtra_comment {
        uuid id PK
        text content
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
├── drizzle/
│   ├── 0000_init.sql          # Complete schema (idempotent, fresh + upgrade)
│   └── meta/                  # Drizzle migration metadata
├── docs/screenshots/          # README screenshots
├── public/                    # Static assets, service worker
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...all]/ # Better Auth handler
│   │   │   ├── upload/        # Authenticated Vercel Blob token route
│   │   │   ├── posts/         # Create / list / detail
│   │   │   ├── comments/      # Create comment
│   │   │   ├── like/          # Like / unlike
│   │   │   ├── follow/        # Follow / unfollow / check
│   │   │   ├── notifications/ # List / mark read
│   │   │   ├── search/        # Search posts / users
│   │   │   └── users/         # Get / update profile
│   │   ├── feed/              # Authenticated feed
│   │   ├── post/[post-id]/    # Post detail + comments
│   │   ├── user/[user-id]/    # Profiles, followers, following
│   │   ├── search/            # Search page
│   │   ├── settings/          # Profile settings
│   │   ├── sign-in/           # Email/password sign-in
│   │   ├── sign-up/           # Registration
│   │   └── layout.tsx         # Root layout / providers
│   ├── components/            # UI + feature components
│   ├── lib/
│   │   ├── auth-client.ts     # Better Auth React client
│   │   └── utils.ts
│   ├── server/
│   │   ├── auth.ts            # Better Auth server instance
│   │   ├── session.ts         # Session helpers for RSC/routes
│   │   └── db/
│   │       ├── index.ts       # Drizzle + postgres connection
│   │       └── schema.ts      # Tables, enums, relations
│   ├── env.js                 # Runtime env validation
│   └── middleware.ts          # Redirects unauthenticated page visits
├── drizzle.config.ts
├── package.json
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
| `BETTER_AUTH_URL` | No (recommended) | Public base URL used by Better Auth (e.g. `http://localhost:3000`, `https://nuvtra.vercel.app`). When omitted, falls back to `VERCEL_URL` or localhost. |
| `NEXT_PUBLIC_SITE_URL` | No (recommended) | Public site base URL used by the server-side search page fetch (e.g. `https://nuvtra.vercel.app`). |
| `NODE_ENV` | No | `development`, `test`, or `production` (defaults to `development`). |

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

Images (post images and profile avatars) are uploaded directly from the browser to Vercel Blob:

1. In Vercel, open **Storage → Create → Blob**, create a **public** store (e.g. `nuvtra-uploads`), and connect it to the project for Production, Preview, and Development.
2. Vercel adds `BLOB_READ_WRITE_TOKEN` to the project environment; run `vercel env pull .env.local` or copy the token into `.env` for local development.
3. Upload flow:
   - Client requests a short-lived token from `POST /api/upload` (requires an authenticated session).
   - The route restricts uploads to `image/jpeg`, `image/png`, `image/webp`, `image/gif`, max 4 MB.
   - Client uploads directly to Vercel Blob and stores the returned public URL on the post/avatar.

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
| `POST` | `/api/upload` | Issue authenticated Vercel Blob client upload token (images ≤ 4 MB) |
| `POST` | `/api/users/get` | Fetch user profile + relations (authenticated) |
| `POST` | `/api/users/update` | Update current user's profile |
| `POST` | `/api/posts/create` | Create a post (author from session) |
| `POST` | `/api/posts/update` | Edit own post content (ownership enforced) |
| `POST` | `/api/posts/delete` | Delete own post (cascades comments/likes/notifications) |
| `GET` | `/api/posts/get` | Cursor-paginated feed: `?limit=10&cursor=...` → `{ posts, nextCursor }` |
| `GET` | `/api/posts/get/[post-id]` | Post detail with author, likes, and first 20 comments + `commentsNextCursor` |
| `POST` | `/api/comments/create` | Comment on a post (trimmed, 1–1000 chars) |
| `POST` | `/api/comments/delete` | Delete own comment |
| `GET` | `/api/comments/get` | Cursor-paginated comments for a post (`?postId=...&limit=...&cursor=...`) |
| `POST` | `/api/like/create` · `/api/like/delete` | Like / unlike a post |
| `POST` | `/api/follow/create` · `/api/follow/delete` | Follow / unfollow a user |
| `GET` | `/api/follow/check` | Check whether current user follows a user |
| `POST` | `/api/notifications/get` · `/api/notifications/mark-read` · `/api/notifications/mark-all-read` | List unread notifications / mark one or all read |
| `GET` | `/api/search/users` · `/api/search/posts` | Search users/posts with `ILIKE` and cursor pagination → `{ users/posts, nextCursor }` |

---

## Testing & Verification

There is currently **no automated test suite** (unit/E2E) in the repository. The following checks and manual verification steps are available:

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

### Manual end-to-end smoke test

Run against local dev (`pnpm dev`) or the live deployment:

1. Sign up with a fresh email/username → redirected to `/feed`.
2. Refresh the page → session persists.
3. Create a text post → appears at the top of the feed.
4. Create a post with an image → image uploads to Vercel Blob and renders publicly.
5. Like and unlike the post → count updates.
6. Open the post → add a comment → comment appears.
7. Sign up as a second user → follow the first user, like and comment on their post.
8. Sign in as the first user → notifications show `LIKE`, `COMMENT`, and `FOLLOW` entries.
9. Search for the other user/post → results render.
10. Update profile/avatar in `/settings` → changes persist after refresh.
11. Sign out → protected routes redirect to `/sign-in`.

### Live deployment smoke test (curl)

```bash
# Public auth session endpoint should return null when signed out
curl -s https://nuvtra.vercel.app/api/auth/get-session

# Unauthenticated page should redirect to /sign-in
curl -sI https://nuvtra.vercel.app/feed

# Unauthenticated upload token request should be rejected
curl -s -X POST https://nuvtra.vercel.app/api/upload \
  -H 'Content-Type: application/json' -H 'Origin: https://nuvtra.vercel.app' \
  -d '{}'
# => {"error":"Unauthorized"} with HTTP 401
```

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
#    POSTGRES_URL, BETTER_AUTH_SECRET, BLOB_READ_WRITE_TOKEN,
#    BETTER_AUTH_URL, NEXT_PUBLIC_SITE_URL

# 4. Deploy to production
pnpm dlx vercel --prod
```

### Environment checklist on Vercel

- `POSTGRES_URL` — Neon/Vercel Postgres pooled connection string.
- `BETTER_AUTH_SECRET` — random secret ≥ 32 chars (mark as secret).
- `BETTER_AUTH_URL` — production URL, e.g. `https://nuvtra.vercel.app`.
- `NEXT_PUBLIC_SITE_URL` — same production URL.
- `BLOB_READ_WRITE_TOKEN` — added automatically by connecting a Blob store.

---

## Known Limitations & Roadmap

- UI copy is in Romanian only.
- Email verification, password reset, and OAuth providers are not implemented yet.
- No automated tests or CI workflow yet.
- Image uploads are limited to 4 MB and image content types.
- Notifications are in-app only (no email/push delivery).
- Search is a simple case-insensitive `LIKE` query; not full-text search.
- Deleting a user cascades to all of their posts, comments, likes, follows, and notifications.

---

## License

This project is open source and available under the [MIT License](./LICENSE).

You are free to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the software, provided the copyright and permission notice are included. See [`LICENSE`](./LICENSE) for details.

Copyright © 2026 Stefan Nasturas.

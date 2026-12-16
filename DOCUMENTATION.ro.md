# Documentație NUVTRA

> Documentație tehnică în limba română. Documentația principală în engleză este în [`README.md`](./README.md).

NUVTRA este o platformă de social media construită cu Next.js 15, TypeScript, PostgreSQL (Neon), Drizzle ORM, Better Auth (self-hosted) și Vercel Blob. Rulează pe Vercel Hobby fără serviciu extern de autentificare.

**Demo live:** [https://nuvtra.vercel.app](https://nuvtra.vercel.app)

---

## Cuprins

1. [Funcționalități](#funcționalități)
2. [Arhitectură](#arhitectură)
3. [Configurare dezvoltare](#configurare-dezvoltare)
4. [Variabile de mediu](#variabile-de-mediu)
5. [Bază de date și migrări](#bază-de-date-și-migrări)
6. [API](#api)
7. [Testare](#testare)
8. [CI și blocarea deploy-urilor](#ci-și-blocarea-deploy-urilor)
9. [Performanță și securitate](#performanță-și-securitate)
10. [Implementare (Vercel)](#implementare-vercel)
11. [Limitări cunoscute](#limitări-cunoscute)
12. [Licență](#licență)

---

## Funcționalități

### Autentificare și cont
- Înregistrare, autentificare și deconectare cu email + parolă prin **Better Auth** (self-hosted, sesiuni în PostgreSQL, cookie-uri HttpOnly).
- Protecția rutelor prin `middleware` + verificare sesiune pe server în API-uri.
- Setări profil: username, email, bio, locație, avatar, **profil privat** (`is_private`), export date cont și ștergere cont (soft delete + revocare sesiuni).
- Roluri `user` / `admin`; contul proprietarului este promovat admin.

### Social
- **Feed** cu tab-urile **Pentru tine** / **Urmărești**, ranking „Pentru tine” bazat pe hashtag-uri din postări apreciate/salvate/urmărite, paginare cursor (`timestamp, id`), scroll infinit.
- **Postări**: text + până la 4 imagini, editare, ștergere soft (`deleted_at`), fixare (un singur pinned per autor), ciorne și programare (`status` + `scheduled_at`; publicare lazy la interogări).
- **Interacțiuni**: like/unlike optimist cu prevenire duplicate la nivel DB, comentarii validate + ștergere proprie + paginare, follow/unfollow cu constrângeri unice + prevenire self-follow, sugestii de urmărire după conexiuni comune.
- **Notificări**: like, comentariu, follow, mențiune (`@username`); marcare citit / toate citite; dedupe parțial unique; unlike/unfollow șterge notificarea pentru a permite re-notificare la re-like/re-follow.
- **Mesagerie directă**: conversații 1:1, istoric paginat, contor necitite, citire automată la deschidere, polling 4–5s.
- **Stories**: imagini + text opțional, expiră automat după 24h (filtrare la interogare), ștergere doar de autor.
- **Bookmarks & colecții**: salvare postări, colecții numite cu count, adăugare/eliminare postări în colecție, vizualizare paginată.
- **Mentions & hashtags**: extragere automate la creare/editare, notificări pentru mențiuni, link-uri către profil/search, trending topics.
- **Căutare**: utilizatori + postări cu debounce 350ms, `ILIKE` cu wildcard-uri escaptate, paginare cursor.
- **Distribuire**: Web Share API sau copiere link în clipboard.

### Creator
- **Creator Studio** `/creator`: totaluri, grafic creștere 14 zile (urmăritori, vizualizări profil, vizualizări postări), metrici per post (vizualizări unice, likes, comentarii, salvări), engagement rate, publicare/ștergere/fixare.
- **Post analytics**: `post_view` unic per `(post_id, viewer_id)`; vizualizările se înregistrează doar pe pagina de detaliu, nu în feed.
- **Profile views**: `profile_view` unic per `(profile_user_id, viewer_id)`.
- Postări pinned afișate primele pe profil.

### Moderare, siguranță și admin
- Raportări (`nuvtra_report`) pentru postări/comentarii/utilizatori, unice per raportator/țintă.
- Blocări (`nuvtra_block`) cu interdicție self-block; utilizatorii blocați sunt excluși din feed, sugestii, căutare și mesagerie.
- `moderation_status` (`visible` / `pending` / `hidden` / `removed`) pe postări și comentarii, filtrat în toate interogările publice.
- Constângeri DB pentru lungimi conținut și limite (postări, comentarii, mesaje, colecții, stories, users, reports).
- **Admin Dashboard** `/admin`: statistici, coadă raportări (revizuire/respingere/ascundere/restaurare), management utilizatori (verificare, rol, soft delete/restore), monitorizare interogări DB.
- Rate limiting pe bază de date pentru login/înregistrare/postări/comentarii/upload-uri; protecție CSRF same-origin pe request-uri mutante; validare magic bytes la upload; eliminare token-uri de sesiune din răspunsurile JSON Better Auth.

### Performanță & UX
- Cache 60s pentru profiluri publice (`unstable_cache`).
- Imagini Next.js optimizate (AVIF/WebP, cache TTL 31 zile, `sizes` responsive, avatare lazy).
- Query-uri feed reduse (un singur count agregat pentru comentarii, fără fetch profil la montarea feed-ului).
- Loading skeletons pe rute + error boundaries global/profil/post.
- Monitorizare interogări DB în memorie (formă normalizată, fără parametri; literali maskați) vizibilă în `/admin` și `/api/admin/db-monitor`.

---

## Arhitectură

- **Frontend:** Next.js 15 App Router, React 18, TypeScript, Tailwind CSS, Radix/shadcn, `next-themes`.
- **Backend:** Next.js Route Handlers, Drizzle ORM + `postgres` (Neon pooled), Better Auth, Vercel Blob.
- **Auth flow:** `/api/auth/[...all]` → Better Auth → PostgreSQL (`nuvtra_session`, `nuvtra_account`, `nuvtra_user`); răspunsurile JSON sunt sanitizate (fără `token` / `session.token`), cookie-ul de sesiune rămâne HttpOnly.
- **Upload flow:** client trimite `FormData` la `POST /api/upload` → verifică sesiune, rate limit, MIME, dimensiune ≤ 4MB și semnătură magic bytes (JPEG/PNG/GIF/WebP) → upload server-side în Vercel Blob cu `put()` → întoarce URL public.
- **Feed:** client cere `/api/posts/get?tab=for-you|following&limit=&cursor=`; API întoarce `{ posts, nextCursor }`, cu `commentsCount` agregat și fără liste complete de comentarii.
- **Cache profile:** `src/server/profiles.ts` folosește `unstable_cache` cu revalidate 60s; datele sunt normalizate serializabil, iar viewerul curent decide accesul la profiluri private.

---

## Configurare dezvoltare

### Cerințe preliminare
- **Node.js 20+** (recomandat Node 22; `.nvmrc` conține `22`, `engines.node` este `>=20.0.0`). Node 18 nu este suportat.
- **pnpm** (managerul unic suportat; `packageManager` fixat la `pnpm@9.12.3`; există doar `pnpm-lock.yaml`).
- PostgreSQL (local Docker sau Neon).
- Vercel Blob store public pentru upload-uri.

### Pași
```bash
git clone https://github.com/kLaz3r/nuvtra.git
cd nuvtra
pnpm install
cp .env.example .env
# completați variabilele din .env
pnpm db:migrate
pnpm dev
```

Deschideți `http://localhost:3000`; utilizatorii neautentificați sunt redirecționați la `/sign-in`, iar conturile noi se creează la `/sign-up`.

---

## Variabile de mediu

Validate în [`src/env.js`](./src/env.js):

| Variabilă | Obligatorie | Descriere |
| --- | --- | --- |
| `POSTGRES_URL` | Da | Connection string PostgreSQL (Neon/Vercel Postgres pooled). |
| `BETTER_AUTH_SECRET` | Da | Secret Better Auth, minim 32 caractere (`openssl rand -base64 32`). |
| `BLOB_READ_WRITE_TOKEN` | Da | Token Vercel Blob (adăugat automat la conectarea store-ului în Vercel). |
| `BETTER_AUTH_URL` | Nu (recomandat) | URL public aplicație (ex. `http://localhost:3000`, `https://nuvtra.vercel.app`); fallback `VERCEL_URL`/localhost. |
| `NODE_ENV` | Nu | `development` / `test` / `production` (implicit `development`). |
| `DB_MONITOR_LOG` | Nu | `true` pentru log-uri JSON structurate ale formelor de query DB (fără parametri). |

Variabile Vercel/infrastructură suplimentare (nu sunt citite direct de aplicație):
- `GITHUB_TOKEN` (Vercel secret) — folosit doar de scriptul de blocare build pentru citirea check-run-urilor GitHub.
- `VERCEL_DEPLOY_HOOK_URL` (GitHub Actions secret) — apelat doar de job-ul `deploy` după ce toate testele trec.

---

## Bază de date și migrări

Schema: [`src/server/db/schema.ts`](./src/server/db/schema.ts), prefix tabele `nuvtra_`; config [`drizzle.config.ts`](./drizzle.config.ts).

Migrări în [`drizzle/`](./drizzle):
- `0000_init.sql` — schemă de bază idempotentă (inclusiv upgrade de la tabele pre-auth)
- `0001_db_hardening.sql` — unique pe likes/follows, check no self-follow, indexuri, unique parțial notificări
- `0002_feed_features.sql` — `hashtags`, `saved_post`
- `0003_social_interactions.sql` — `message`, `story`, `collection`, `collection_post`, `mentions`, `verified`
- `0004_creator_experience.sql` — `post_view`, `profile_view`, `media_urls`, `pinned`, `post_status`, `scheduled_at`
- `0005_safety_moderation.sql` — `report`, `block`, `moderation_status`, `deleted_at`, `is_private`, check-uri lungimi/limite
- `0006_admin_role.sql` — `users.role` + check `user`/`admin`
- `0007_rate_limits.sql` — `rate_limit` pentru rate limiting atomic

Comenzi:
```bash
pnpm db:generate   # generează migrare din schema
pnpm db:migrate    # aplică migrările
pnpm db:push       # push direct schema (dezvoltare)
pnpm db:studio     # Drizzle Studio
```

---

## API

Toate rutele mutante derivă identitatea din sesiunea Better Auth și verifică proprietatea; rutele admin cer `role = 'admin'`. Request-urile mutante cross-site sunt respinse cu `403`.

| Metodă | Rută | Rol |
| --- | --- | --- |
| GET/POST | `/api/auth/[...all]` | Better Auth (rate limit + sanitizare token) |
| POST | `/api/upload` | Upload multipart validat server-side în Vercel Blob |
| POST | `/api/users/get` · `/api/users/update` | Profil utilizator (email ascuns pentru alți utilizatori) / actualizare |
| POST | `/api/users/delete` | Soft delete cont curent + revocare sesiuni |
| GET | `/api/users/export` | Export JSON date proprii (fără secrete/token-uri) |
| POST | `/api/posts/create` · `/api/posts/update` · `/api/posts/delete` | Creare (media ≤4, status, scheduledAt) / editare / soft delete |
| POST | `/api/posts/publish` · `/api/posts/pin` | Publicare ciornă/programată / fixare (un singur pinned) |
| POST | `/api/posts/save` · `/api/posts/unsave` | Salvare / eliminare din salvate |
| GET | `/api/posts/get` | Feed cursor paginated (`tab=for-you\|following`) → `{posts, nextCursor}` |
| GET | `/api/posts/get/[post-id]` | Detaliu + primele 20 comentarii + `commentsNextCursor` |
| GET | `/api/posts/saved` · `/api/posts/trending` | Salvate paginate / hashtag-uri trending 30 zile |
| POST | `/api/posts/view` · `/api/profile/view` | Tracking vizualizări unice (fără self) |
| POST | `/api/comments/create` · `/api/comments/delete` | Comentariu 1–1000 caractere / ștergere propriu |
| GET | `/api/comments/get` | Comentarii paginate pentru postare |
| POST | `/api/like/create` · `/api/like/delete` | Like / unlike idempotent |
| POST | `/api/follow/create` · `/api/follow/delete` | Follow / unfollow idempotent |
| GET | `/api/follow/check` · `/api/follow/suggestions` | Verificare follow / sugestii |
| GET/POST | `/api/followers/get` · `/api/following/get` | Liste urmăritori/urmăriți (autentificat) |
| POST | `/api/notifications/get` · `/mark-read` · `/mark-all-read` | Notificări necitite / marcare |
| POST | `/api/messages/send` · GET `/api/messages/get` · `/api/messages/conversations` | Mesagerie directă |
| GET/POST | `/api/stories` · POST `/api/stories/delete` | Stories 24h |
| GET/POST | `/api/collections` · `/add` · `/remove` · `/delete` · GET `/posts` | Colecții de bookmarks |
| POST | `/api/reports` · GET/POST `/api/blocks` | Raportări / blocări |
| GET | `/api/search/users` · `/api/search/posts` | Căutare `ILIKE` cursor paginated |
| GET | `/api/creator/analytics` | Statistici creator + creștere 14 zile |
| GET | `/api/admin/overview` · `/db-monitor` | Statistici admin + monitor DB (admin) |
| POST | `/api/admin/moderate` · `/reports/update` · `/users/update` | Moderare conținut, raportări, utilizatori (admin) |

---

## Testare

| Strat | Unealtă | Locație | Comandă |
| --- | --- | --- | --- |
| Unit + UI (RTL/jsdom) | Vitest | `tests/unit/` | `pnpm test:unit` |
| Integrare (PostgreSQL real) | Vitest | `tests/integration/` | `pnpm test:integration` |
| Toate testele Vitest | Vitest | `tests/` | `pnpm test` |
| End-to-end | Playwright (Chromium) | `e2e/` | `pnpm test:e2e` |

Testele de integrare folosesc `POSTGRES_URL` și își curăță datele create. Testele E2E creează utilizatori `e2e_*@example.com` și îi șterg în `afterAll`; pot rula împotriva unui server pornit cu `E2E_BASE_URL` sau pornesc automat `pnpm dev`.

Verificări statice:
```bash
pnpm lint        # ESLint CLI
pnpm typecheck   # tsc --noEmit
pnpm check       # lint + typecheck
pnpm format:check
pnpm build
```

Acoperire principală: auth/redirect, creare/ștergere postări, like duplicat, follow/self-follow, comentarii invalide/ștergere, notificări, upload valid/invalid + magic bytes, rate limiting, CSRF, export date fără secrete, colecții, stories 24h, mesagerie, moderare/admin, creator analytics, draft/programare/pin, feed ranking/hashtags/salvate/trending.

---

## CI și blocarea deploy-urilor

Workflow: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml), pe push/PR:
1. **unit** — install frozen, lint, typecheck, `pnpm test:unit`
2. **integration** — PostgreSQL 16 service, migrate, `pnpm test:integration`
3. **e2e** — PostgreSQL 16 service, migrate, Chromium cu dependențe, `pnpm test:e2e`
4. **build** — `pnpm build` (după unit + integration)
5. **deploy** — doar pe push în `main`, `needs: [unit, integration, e2e, build]`, apelează deploy hook-ul Vercel

**Blocarea deploy-urilor:** Vercel Ignore Build Step rulează `node scripts/vercel-ignore-build.mjs`, care interoghează GitHub check-runs pentru commit și anulează build-ul până când job-urile `unit`, `integration`, `e2e`, `build` sunt toate `success`. Job-ul `deploy` apelează deploy hook-ul doar după ce toate cele patru trec. Sunt configurate: secret Vercel `GITHUB_TOKEN` (citire check-runs) și secret GitHub Actions `VERCEL_DEPLOY_HOOK_URL`.

---

## Performanță și securitate

### Performanță
- Cache 60s pentru profiluri publice; randare profil fără N+1 query-uri.
- Imagini AVIF/WebP, `minimumCacheTTL` 31 zile, `sizes` responsive, avatare lazy/async.
- Feed fără fetch `/api/users/get` la montare; comentarii agregate ca `commentsCount`; tracking vizualizări doar pe detaliu.
- Monitorizare DB: `src/server/db/monitor.ts` + admin `/admin`/`/api/admin/db-monitor`; fără parametri, literali maskați.

### Securitate
- Rate limiting DB atomic: login 20/15min (IP+email), înregistrare 10/oră (IP+email), postări 20/oră/user, comentarii 30/10min/user, upload 60/oră/user; fail-closed 503.
- CSRF: middleware respinge `Origin` diferit sau `Sec-Fetch-Site: cross-site` pe request-uri mutante `/api/*`.
- Autorizare server-side pe toate mutațiile + verificare proprietate/admin.
- Upload: MIME + dimensiune + magic bytes înainte de `put()` către Vercel Blob.
- Token-uri: răspunsurile JSON Better Auth sunt sanitizate (`token`, `session.token` eliminate); cookie-urile rămân HttpOnly; exportul de date nu include conturi/sesiuni/parole.
- Headere cache: rutele private folosesc `private, no-store`.

---

## Implementare (Vercel)

Producție: [https://nuvtra.vercel.app](https://nuvtra.vercel.app) pe Vercel Hobby.

```bash
pnpm dlx vercel login
pnpm dlx vercel link --project nuvtra
pnpm dlx vercel --prod
```

Variabile Vercel necesare: `POSTGRES_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BLOB_READ_WRITE_TOKEN` (Blob), plus `GITHUB_TOKEN` pentru gate-ul de build. Pentru deploy automat gated, păstrați Ignore Build Step `node scripts/vercel-ignore-build.mjs` și secretul GitHub `VERCEL_DEPLOY_HOOK_URL`.

---

## Limitări cunoscute

- Interfața este în limba română.
- Email verification, resetare parolă și OAuth nu sunt implementate.
- Mesageria folosește polling (4–5s), nu WebSocket/Realtime.
- Postările programate sunt publicate lazy la următoarea interogare (fără cron dedicat).
- Stories expirate sunt filtrate lazy (fără job de purge).
- Cache-ul de profil este bazat pe timp (60s), fără invalidare activă pe fiecare mutație.
- Metricile monitorului DB sunt per instanță și se resetează la cold start.
- Verificarea utilizatorilor se face din `/admin` (fără flux self-service).
- Upload-urile sunt limitate la imagini ≤ 4MB (JPEG/PNG/GIF/WebP); fără video/audio.
- Notificările sunt doar în aplicație (fără email/push).
- Căutarea folosește `ILIKE`, nu full-text search.
- Ștergerea postărilor/conturilor este soft (`deleted_at`); restaurarea conturilor se face din `/admin`.

---

## Licență

Proiect open source sub **[MIT License](./LICENSE)**.

Copyright © 2026 Stefan Nasturas.

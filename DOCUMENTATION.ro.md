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
6. [Stocare (Vercel Blob)](#stocare-vercel-blob)
7. [API](#api)
8. [Testare](#testare)
9. [CI și blocarea deploy-urilor](#ci-și-blocarea-deploy-urilor)
10. [Performanță și securitate](#performanță-și-securitate)
11. [Implementare (Vercel)](#implementare-vercel)
12. [Limitări cunoscute](#limitări-cunoscute)
13. [Licență](#licență)

---

## Funcționalități

### Autentificare și cont
- Cont creat cu **handle unic + parolă** prin **Better Auth** (self-hosted, sesiuni în PostgreSQL, cookie-uri HttpOnly). Handle-ul este normalizat la lowercase, are 3–50 caractere (`[a-z0-9_.]`) și este **permanent/imutabil**; autentificarea se face cu handle-ul (case-insensitive), nu cu email.
- Better Auth cere intern un câmp `email`; aplicația salvează un email sintetic `<hex-handle>@nuvtra.local`, care nu este afișat, nu este editabil și nu este expus în DTO-urile publice (migrarea `0009` rescrie conturile existente).
- Parola minimă: 8 caractere. Numele afișat poate fi schimbat o dată la 14 zile (`user.name_changed_at`, migrarea `0008`).
- Protecția rutelor prin `middleware` + verificare sesiune pe server în API-uri; rutele publice fără sesiune sunt `/`, `/sign-in`, `/sign-up`, `/feed`, `/search`, `/post/:id`, `/user/:id`, `/robots.txt`, `/sitemap.xml`. Restul zonelor (`/settings`, `/creator`, `/messages`, `/saved`, `/admin`, listele legacy followers/following) redirecționează la `/sign-in`.
- **Mod vizitator (read-only)**: vizitarea `/` deschide `/feed` în mod vizitator, iar pe paginile `/sign-in` sau `/sign-up` există și opțiunea **„Continuă ca vizitator”**. Vizitatorii pot citi feed-ul public (`/feed`), căutarea, detaliile postărilor, profilurile publice, stories, trending topics și sugestiile de urmărire, fără a vedea conturi private/șterse, ciorne sau conținut moderat. Postarea, like-urile, comentariile, salvările, follow-urile, crearea de stories, upload-urile, mesageria, notificările, colecțiile, Creator Studio, Settings și Admin rămân blocate în spatele autentificării: acțiunile din UI redirecționează la `/sign-in`, iar API-urile mutante întorc `401`.
- Setări profil: handle (read-only), nume afișat (cooldown 14 zile), țară (selector dintr-o listă ISO în `src/lib/countries.ts`, salvată ca cod de țară), bio (max. 500 caractere), avatar, **profil privat** (`is_private`), export date cont și ștergere cont (soft delete + revocare sesiuni).
- Roluri `user` / `admin`; contul proprietarului este promovat admin.
- Conturile șterse nu mai pot crea sesiuni și pot fi restaurate din `/admin`.

### Social
- **Feed** cu tab-urile **Pentru tine** / **Urmărești**, ranking „Pentru tine” bazat pe hashtag-uri din postări apreciate/salvate/urmărite (snapshot de interese stocat în cursor pentru paginare stabilă), paginare cursor (`timestamp, id`), scroll infinit. Tab-ul „Urmărești” conține doar postările conturilor urmărite (fără propriile postări).
- **Postări**: text + până la 4 imagini, editare, ștergere soft (`deleted_at`), fixare (un singur pinned per autor), ciorne și programare (`status` + `scheduled_at`; publicare lazy la interogări). Ciornele/programatele se creează deocamdată doar prin API; Creator Studio poate publica imediat, fixa și șterge postări.
- **Interacțiuni**: like/unlike optimist cu prevenire duplicate la nivel DB, comentarii validate + ștergere proprie + paginare, follow/unfollow cu constrângeri unice + prevenire self-follow, sugestii de urmărire după conexiuni comune.
- **Notificări**: `LIKE`, `COMMENT`, `FOLLOW`, `MENTION`, `MESSAGE`; marcare citit / toate citite; dedupe parțial unique pentru like/follow active; unlike/unfollow șterge notificarea pentru a permite re-notificare la re-like/re-follow; notificările `MESSAGE` se actualizează în loc pentru același expeditor cât timp sunt necitite.
- **Mesagerie directă**: conversații 1:1, istoric paginat cu cursor, contor necitite, marcare automată la citire (inclusiv notificările `MESSAGE`), emoji picker, polling conștient de vizibilitate (8s fir deschis / 15s lista conversațiilor, pauză când tab-ul e ascuns), panou plutitor pe desktop (`lg+`) și pagină `/messages` pe mobil. Mesajele noi creează/actualizează o notificare `MESSAGE` per expeditor/fir și redă un sunet local după prima interacțiune a utilizatorului; mesageria este blocată între conturi blocate sau către conturi private ne-urmărite.
- **Stories**: imagini + text opțional (max. 300 caractere), expiră automat după 24h (filtrare la interogare), ștergere doar de autor.
- **Bookmarks & colecții**: salvare postări, colecții numite (1–50 caractere, unice per utilizator) cu count, adăugare/eliminare postări, vizualizare paginată; verificări de proprietate.
- **Mentions & hashtags**: extragere automată la creare/editare, notificări pentru mențiuni, link-uri către profil/search, trending topics.
- **Căutare**: utilizatori + postări cu debounce 350ms, `ILIKE` cu wildcard-uri escapate, indexuri GIN `pg_trgm`, paginare cursor; necesită autentificare; exclude conținut privat/blocked.
- **Profiluri**: URL `/user/:id` sau `/user/:username`; țară cu flag/etichetă, badge verificare, bio, dată înscriere, modal-uri Urmăritori/Urmăriți paginate (`/api/users/follows`), postări de profil paginate și pinned-first (`/api/users/posts`), profil privat cu „Cont privat” și blocare conținut/lists/stories/mesagerie pentru ne-urmăritori.
- **Distribuire**: Web Share API sau copiere link în clipboard.

### Creator
- **Creator Studio** `/creator`: totaluri, grafic creștere 14 zile (urmăritori, vizualizări profil, vizualizări postări), metrici per post (vizualizări unice, likes, comentarii, salvări), engagement rate, publicare/ștergere/fixare.
- **Post analytics**: `post_view` unic per `(post_id, viewer_id)`; vizualizările se înregistrează doar pe pagina de detaliu, nu în feed.
- **Profile views**: `profile_view` unic per `(profile_user_id, viewer_id)`; vizualizările profilurilor private se înregistrează doar pentru urmăritori, iar auto-vizualizările sunt ignorate.
- Postările pinned afișate primele pe profil.

### Moderare, siguranță și admin
- Raportări (`nuvtra_report`) pentru postări/comentarii/utilizatori, unice per raportator/țintă; raportarea propriului conținut este respinsă (`400`).
- Blocări (`nuvtra_block`) cu interdicție self-block; utilizatorii blocați (în ambele direcții) sunt excluși din feed, sugestii, căutare, profiluri, interacțiuni și mesagerie.
- `moderation_status` (`visible` / `pending` / `hidden` / `removed`) pe postări și comentarii, filtrat în toate interogările publice.
- Constângeri DB pentru lungimi conținut și limite (postări, comentarii, mesaje, colecții, stories, users, reports) + constrângeri unice și check-uri.
- DTO-uri publice explicite: utilizatorii expun doar `id`, `name`, `username`, `avatar`, `image`, `bio`, `location`, `verified`, `isPrivate`, `createdAt` (fără email/rol/stare ștergere); DTO-urile de postare elimină `deletedAt`, `moderationStatus`, `status`, `scheduledAt` și agregă `likesCount`/`likedByMe`/`commentsCount`.
- Validare Zod pe request-uri (profil, postări, comentarii, mesaje, raportări, URL-uri media pe host-uri permise).
- **Admin Dashboard** `/admin`: statistici, coadă raportări (revizuire/respingere/ascundere/restaurare), management utilizatori (verificare, rol, soft delete/restore; auto-demovare/auto-ștergere blocate), monitorizare interogări DB.
- Rate limiting pe bază de date pentru autentificare/postări/comentarii/upload-uri/mesaje/like-uri/follow-uri/blocări/raportări/vizualizări; protecție CSRF same-origin pe request-uri mutante; validare magic bytes + re-encodare `sharp` la upload; eliminare token-uri de sesiune din răspunsurile JSON Better Auth; export de date fără secrete/token-uri.
- `/robots.txt` și `/sitemap.xml` publice, limitate la paginile publice de intrare/autentificare.

### UI, performanță & UX
- Layout responsive: sidebar vertical cu iconițe în dreapta pe desktop (`lg+`), bară de navigare jos + drawer hamburger pe mobil, panou plutitor de mesaje pe desktop, dialoguri cu scroll lock.
- Temă light/dark (`next-themes`), animații subtile, skeletons shimmer, error boundaries.
- PWA: manifest + iconițe + service worker (`public/sw.js`) doar în producție; navigările și asset-urile Next.js folosesc network-first, fișierele statice cache-first, iar request-urile non-GET/API nu sunt interceptate. În dezvoltare worker-ul și cache-urile sunt dezînregistrate/curățate automat.
- Cache 60s pentru profiluri publice (`unstable_cache` + `revalidateTag("profiles")` la mutații).
- Imagini Next.js optimizate (AVIF/WebP, cache TTL 31 zile, `sizes` responsive, avatare lazy).
- Query-uri feed reduse (count agregat pentru comentarii, sumar likes fără rânduri complete, fără fetch profil la montarea feed-ului); paginare cursor pentru postări de profil, liste de urmăritori/urmăriți și căutare.
- Indexuri `pg_trgm`/GIN pentru căutare și hashtag-uri, index parțial pentru publicarea postărilor programate, index pentru conversații.
- Loading skeletons pe rute + error boundaries global/profil/post.
- Monitorizare interogări DB în memorie (formă normalizată, fără parametri; literali maskați) vizibilă în `/admin` și `/api/admin/db-monitor`.
- Polling conștient de vizibilitate pentru notificări (20s), fir mesaje (8s), lista conversațiilor (15s), cu pauză când tab-ul este ascuns și reluare imediată la revenire.

---

## Arhitectură

- **Frontend:** Next.js 15 App Router, React 18, TypeScript, Tailwind CSS, Radix/shadcn, `next-themes`, componente client pentru feed/DM/notificări/upload.
- **Backend:** Next.js Route Handlers, Drizzle ORM + `postgres` (Neon pooled), Better Auth, Vercel Blob, `sharp`.
- **Auth flow:** utilizatorul introduce handle + parolă → clientul mapează handle-ul cu `handleToEmail()` în emailul intern sintetic → `POST /api/auth/sign-in/email` (sau `/sign-up/email`) → rate limiting în handler → Better Auth → PostgreSQL (`nuvtra_session`, `nuvtra_account`, `nuvtra_user`); hook-urile Better Auth validează handle-ul, forțează emailul intern și blochează modificarea username/email/name prin API-ul Better Auth; răspunsurile JSON sunt sanitizate (fără `token` / `session.token`), cookie-ul de sesiune rămâne HttpOnly.
- **Upload flow:** client trimite `FormData` la `POST /api/upload` → verifică sesiune, rate limit, MIME, dimensiune ≤ 4MB și semnătură magic bytes (JPEG/PNG/GIF/WebP) → respinge imagini > 8192×8192 sau > 40 MP → re-encodare cu `sharp` (rotate, resize max 2048px, strip EXIF/GPS) → upload server-side în Vercel Blob cu `put()` → întoarce URL public.
- **Guest flow:** vizitatorul nu are sesiune/cookie și nu există utilizator anonim în DB; `middleware` permite `/`, `/sign-in`, `/sign-up`, `/feed`, `/search`, `/post/:id`, `/user/:id`, `/robots.txt`, `/sitemap.xml`, iar restul rutelor redirecționează la `/sign-in?redirect=...`. Rutele publice de citire primesc un `viewerId` nullable (`null` pentru vizitatori): `getHiddenAuthorIds(null)` ascunde autorii șterși/privați, `canViewAuthorContent(null, authorId)` blochează conținutul privat/șters, iar feed-ul/postările întorc doar conținut `published` + `visible` + non-șters, cu `saved: false`, `likedByMe: false` și fără personalizare. UI-ul ascunde/blochează acțiunile care necesită cont și redirecționează la `/sign-in`, iar API-urile mutante rămân `401`.
- **Feed:** client cere `/api/posts/get?tab=for-you|following&limit=&cursor=`; API întoarce `{ posts, nextCursor }`, cu `commentsCount`, `likesCount`, `likedByMe`, DTO-uri de autor publice și fără liste complete de comentarii/like-uri. Înainte de citire se publică lazy postările programate scadente.
- **Cache profile:** `src/server/profiles.ts` folosește `unstable_cache` cu revalidate 60s și tag `profiles`; datele sunt normalizate serializabil, mutațiile apelează `invalidateProfileCache()` (`revalidateTag`), iar viewerul curent decide accesul la profiluri private. Postările de profil și listele de urmăritori sunt interogate separat, paginat.
- **Vizibilitate & autorizare:** `src/server/visibility.ts` centralizează regulile pentru conținut ascuns (blocări bidirecționale, conturi șterse, conturi private ne-urmărite); rutele publice/de mutație aplică verificări de sesiune, proprietate și admin.
- **PWA/SEO:** `ServiceWorkerManager` înregistrează `/sw.js` doar în producție; `src/app/robots.ts` și `src/app/sitemap.ts` folosesc `getSiteUrl()` (`BETTER_AUTH_URL` → `NEXT_PUBLIC_SITE_URL` → URL-uri Vercel → localhost).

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

Deschideți `http://localhost:3000`; utilizatorii neautentificați sunt redirecționați la `/sign-in`, iar conturile noi se creează la `/sign-up`. Crearea contului cere handle, nume afișat, parolă (min. 8), țară și bio opțional; autentificarea se face cu handle-ul.

---

## Variabile de mediu

Validate în [`src/env.js`](./src/env.js). `NEXT_PUBLIC_SITE_URL` și `DB_MONITOR_LOG` sunt citite direct prin `process.env` (`src/lib/site-url.ts`, respectiv monitorul DB).

| Variabilă | Obligatorie | Descriere |
| --- | --- | --- |
| `POSTGRES_URL` | Da | Connection string PostgreSQL (Neon/Vercel Postgres pooled). |
| `BETTER_AUTH_SECRET` | Da | Secret Better Auth, minim 32 caractere (`openssl rand -base64 32`). |
| `BLOB_READ_WRITE_TOKEN` | Da | Token Vercel Blob (adăugat automat la conectarea store-ului în Vercel). |
| `ALLOWED_MEDIA_HOSTS` | Nu | Hostname-uri suplimentare (separate prin virgulă) permise pentru URL-uri media; Vercel Blob și GitHub sunt permise implicit. |
| `NEXT_PUBLIC_ANALYTICS_SRC` · `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID` | Nu | Script analytics opțional; se încarcă doar când ambele sunt setate. |
| `BETTER_AUTH_URL` | Nu (recomandat) | URL public aplicație (ex. `http://localhost:3000`, `https://nuvtra.vercel.app`); fallback `VERCEL_URL`/localhost. Folosit și prioritar ca URL de bază pentru `robots.txt`/`sitemap.xml`. |
| `NEXT_PUBLIC_SITE_URL` | Nu | Fallback URL public pentru `robots.txt`/`sitemap.xml` când `BETTER_AUTH_URL` nu e setat (apoi `VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`, localhost). |
| `NODE_ENV` | Nu | `development` / `test` / `production` (implicit `development`). |
| `DB_MONITOR_LOG` | Nu | `true` pentru log-uri JSON structurate ale formelor de query DB (fără parametri). |
| `E2E_BASE_URL` | Nu | Rulează testele Playwright împotriva unui server/deployment deja pornit în loc să pornească `pnpm dev`. |

Variabile Vercel/infrastructură suplimentare (nu sunt necesare în dezvoltarea locală):
- `GITHUB_TOKEN` (Vercel secret) — folosit doar de scriptul de blocare build pentru citirea check-run-urilor GitHub.
- `VERCEL_DEPLOY_HOOK_URL` (GitHub Actions secret) — apelat doar de job-ul `deploy` după ce toate testele trec.

---

## Bază de date și migrări

Schema: [`src/server/db/schema.ts`](./src/server/db/schema.ts), prefix tabele `nuvtra_`; config [`drizzle.config.ts`](./drizzle.config.ts).

Tabele principale: `user`, `session`, `account`, `verification`, `post`, `comment`, `like`, `saved_post`, `notification`, `follow`, `post_view`, `profile_view`, `report`, `block`, `message`, `story`, `collection`, `collection_post`, `rate_limit`.

Migrări în [`drizzle/`](./drizzle):
- `0000_init.sql` — schemă de bază idempotentă (inclusiv upgrade de la tabele pre-auth)
- `0001_db_hardening.sql` — unique pe likes/follows, check no self-follow, indexuri, unique parțial notificări
- `0002_feed_features.sql` — `hashtags`, `saved_post`
- `0003_social_interactions.sql` — `message`, `story`, `collection`, `collection_post`, `mentions`, `verified`
- `0004_creator_experience.sql` — `post_view`, `profile_view`, `media_urls`, `pinned`, `post_status`, `scheduled_at`
- `0005_safety_moderation.sql` — `report`, `block`, `moderation_status`, `deleted_at`, `is_private`, check-uri lungimi/limite
- `0006_admin_role.sql` — `users.role` + check `user`/`admin`
- `0007_rate_limits.sql` — `rate_limit` pentru rate limiting atomic
- `0008_neat_praxagora.sql` — `user.name_changed_at` (cooldown nume afișat)
- `0009_username_handle_emails.sql` — rescrie emailurile existente în adrese interne derivate din handle (`<hex>@nuvtra.local`)
- `0010_sturdy_marrow.sql` — adaugă `MESSAGE` în enum-ul `notification_type`
- `0011_performance_security_indexes.sql` — extensia `pg_trgm`, indexuri GIN pe `username`/`name`/`bio`/`post.content`/`post.hashtags`, index parțial pentru postări programate, index conversații mesaje

Constrângeri și indexuri importante:
- Unique `(user_id, post_id)` pe like-uri și salvări, `(follower_id, following_id)` pe follow-uri, nume de colecție unic per utilizator, `(post_id, viewer_id)` / `(profile_user_id, viewer_id)` pe vizualizări, pereche colecție-post unică.
- Check-uri împotriva self-follow și self-block; unique parțial pentru notificări LIKE/FOLLOW active.
- Check-uri de lungime: postare 1–5000 + max 4 media, comentariu 1–1000, mesaj 1–2000, colecție 1–100, caption story ≤300, username/email/bio/locație, reason/details raport.
- Enum-uri `moderation_status`, `report_status`, `report_target_type`, `post_status`, `notification_type` (inclusiv `MESSAGE`).

Comenzi:
```bash
pnpm db:generate   # generează migrare din schema
pnpm db:migrate    # aplică migrările
pnpm db:push       # push direct schema (dezvoltare)
pnpm db:studio     # Drizzle Studio
```

Postgres local opțional prin Docker: `./start-database.sh`.

---

## Stocare (Vercel Blob)

1. În Vercel: **Storage → Create → Blob**, store public (ex. `nuvtra-uploads`), conectat la Production/Preview/Development.
2. Vercel adaugă `BLOB_READ_WRITE_TOKEN`; local se poate copia în `.env` sau folosi `vercel env pull .env.local`.
3. Flux upload:
   - Clientul trimite fișier multipart la `POST /api/upload` (sesiune autentificată + rate limit 60/oră).
   - Se validează MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), dimensiune ≤ 4 MB și magic bytes.
   - `sharp` respinge inputuri > 8192×8192 sau > 40 MP, rotește după EXIF, redimensionează în limita 2048px și elimină metadatele EXIF/GPS înainte de `put()` în Vercel Blob.
   - URL-urile media din postări/stories/avatare sunt limitate la host-ul Vercel Blob + `ALLOWED_MEDIA_HOSTS`; blob-urile gestionate sunt șterse când media este eliminată sau postări/stories/avatare/conturi sunt șterse/înlocuite.

Fără `BLOB_READ_WRITE_TOKEN`, restul aplicației funcționează, dar upload-urile eșuează (variabila este obligatorie în validarea env).

---

## API

Toate rutele mutante derivă identitatea din sesiunea Better Auth și verifică proprietatea; rutele admin cer `role = 'admin'`. Request-urile mutante cross-site sunt respinse cu `403`. Rutele de citire pentru vizitatori (`GET /api/posts/get` pe tab-ul For You, `GET /api/posts/get/[post-id]`, `GET /api/comments/get`, `GET /api/users/posts`, `GET /api/users/follows`, `GET /api/search/users`, `GET /api/search/posts`, `GET /api/posts/trending`, `GET /api/stories`, `GET /api/follow/suggestions`) funcționează și fără sesiune, dar întorc doar conținut public; `GET /api/posts/get?tab=following` și rutele private/personale cer autentificare. Regulile de vizibilitate pentru conturi private și blocări sunt aplicate server-side. DTO-urile publice de utilizator nu conțin `email`, `role` sau stare de ștergere; DTO-urile de postare elimină câmpurile interne de moderare/programare.

| Metodă | Rută | Rol |
| --- | --- | --- |
| GET/POST | `/api/auth/[...all]` | Better Auth (sign-up/sign-in/sign-out/session; rate limit + sanitizare token; clientul mapează handle→email intern) |
| POST | `/api/upload` | Upload multipart validat server-side (MIME, 4 MB, magic bytes, `sharp`, max 2048px) în Vercel Blob |
| POST | `/api/users/get` | Profil propriu (cu counts + `nameChangedAt`) sau profil public al altui utilizator (blocați → `404`) |
| POST | `/api/users/update` | Actualizare nume afișat (o dată/14 zile), bio, țară, avatar, `isPrivate`; handle/email imutabile |
| GET | `/api/users/follows` | Liste paginate Urmăritori/Urmăriți: `?type=followers\|following&userId=&limit&cursor` → `{ users, nextCursor }` (respectă privat/blocked; vizitatorii primesc `[]` pentru profiluri private și liste publice pentru profiluri publice) |
| GET | `/api/users/posts` | Postări publice paginate pentru profil (`?userId=&limit&cursor`), pinned-first, respectă privat/blocked; accesibil și vizitatorilor pentru profiluri publice |
| POST | `/api/posts/create` · `/api/posts/update` · `/api/posts/delete` | Creare (media ≤4, status, scheduledAt viitor) / editare / soft delete + cleanup blob |
| POST | `/api/posts/publish` · `/api/posts/pin` | Publicare ciornă/programată / fixare (un singur pinned) |
| POST | `/api/posts/save` · `/api/posts/unsave` | Salvare / eliminare din salvate |
| GET | `/api/posts/get` | Feed cursor paginated (`tab=for-you\|following`) → `{posts, nextCursor}`; For You funcționează pentru vizitatori (doar postări publice), tab-ul following cere autentificare |
| GET | `/api/posts/get/[post-id]` | Detaliu + primele 20 comentarii + `commentsNextCursor`; accesibil vizitatorilor pentru postări publice publicate |
| GET | `/api/posts/saved` · `/api/posts/trending` | Salvate paginate (auth) / hashtag-uri trending 30 zile (accesibil și vizitatorilor; exclude autori privați/șterși) |
| POST | `/api/posts/view` · `/api/profile/view` | Tracking vizualizări unice (fără self; private/blocked gate; rate limit) |
| POST | `/api/comments/create` · `/api/comments/delete` | Comentariu 1–1000 caractere / ștergere propriu |
| GET | `/api/comments/get` | Comentarii paginate pentru postare; accesibil vizitatorilor dacă postarea este publică/publicată și vizibilă |
| POST | `/api/like/create` · `/api/like/delete` | Like / unlike idempotent |
| POST | `/api/follow/create` · `/api/follow/delete` | Follow / unfollow idempotent |
| GET | `/api/follow/check` · `/api/follow/suggestions` | Verificare follow (auth) / sugestii (accesibile și vizitatorilor, ordonate după followers, `mutual: 0`) |
| POST | `/api/followers/get` · `/api/following/get` | Endpoint-uri legacy cu rânduri brute de follow (`{ userId? }`, `Cache-Control: private, no-store`); UI folosește `/api/users/follows` |
| POST | `/api/notifications/get` · `/mark-read` · `/mark-all-read` | Notificări necitite / marcare (ownership) |
| POST | `/api/messages/send` · GET `/api/messages/get` · GET `/api/messages/conversations` | Mesagerie directă (blocări/privat verificate; notificări `MESSAGE`) |
| GET/POST | `/api/stories` · POST `/api/stories/delete` | Stories 24h (imagine obligatorie, caption ≤300); GET este accesibil și vizitatorilor și ascunde autorii privați/șterși |
| GET/POST | `/api/collections` · POST `/add` · `/remove` · `/delete` · GET `/posts` | Colecții de bookmarks (nume 1–50, ownership) |
| POST | `/api/reports` · GET/POST `/api/blocks` | Raportări (self-report respins, unic per raportator/țintă) / listă și blocare-deblocare (`{ userId, blocked? }`) |
| GET | `/api/search/users` · `/api/search/posts` | Căutare `ILIKE` cursor paginated (`searchQuery`); accesibilă și vizitatorilor, cu conținut privat/blocked ascuns |
| GET | `/api/creator/analytics` | Statistici creator + creștere 14 zile (publică și postările programate scadente) |
| GET | `/api/users/export` · POST `/api/users/delete` | Export JSON date proprii (fără secrete/token-uri, `no-store`) / soft delete + revocare sesiuni |
| GET | `/api/admin/overview` · `/db-monitor` | Statistici admin + monitor DB (admin) |
| POST | `/api/admin/moderate` · `/reports/update` · `/users/update` | Moderare conținut, raportări, utilizatori (admin; auto-demovare/auto-ștergere blocate) |

Rute metadata publice (fără sesiune): `GET /robots.txt` și `GET /sitemap.xml` (expun doar `/`, `/sign-in`, `/sign-up`).

---

## Testare

| Strat | Unealtă | Locație | Comandă |
| --- | --- | --- | --- |
| Unit + UI (RTL/jsdom) | Vitest | `tests/unit/` | `pnpm test:unit` |
| Integrare (PostgreSQL real) | Vitest | `tests/integration/` | `pnpm test:integration` |
| Toate testele Vitest | Vitest | `tests/` | `pnpm test` |
| End-to-end | Playwright (Chromium) | `e2e/` | `pnpm test:e2e` |

Testele de integrare folosesc `POSTGRES_URL` și își curăță datele create. Testele E2E creează utilizatori `e2e_*` (emailul intern este derivat din handle) și îi șterg în `afterAll` după `username`/`email`; pot rula împotriva unui server pornit cu `E2E_BASE_URL` sau pornesc automat `pnpm dev`.

Verificări statice:
```bash
pnpm lint        # ESLint CLI
pnpm typecheck   # tsc --noEmit
pnpm check       # lint + typecheck
pnpm format:check
pnpm build
```

Acoperire principală: auth/redirect, protecție rute publice (robots/sitemap) și acces read-only pentru vizitatori (feed/post/profil/search publice, mutații `401`), creare/ștergere postări + cleanup, like duplicat + metadata agregată, follow/self-follow, comentarii invalide/ștergere, notificări (like/comment/follow/mention/message), upload valid/invalid + magic bytes + spoofing, rate limiting, CSRF, export date fără secrete, colecții, stories 24h, mesagerie + unread/read + notificare `MESSAGE`, moderare/admin, creator analytics, draft/programare/pin, view tracking + gate pentru profil privat, feed ranking/hashtags/salvate/trending, control acces (privat/blocări/guest/DTO-uri fără câmpuri private), validare request-uri.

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
- Cache 60s pentru identitatea și counts-urile profilurilor publice (`unstable_cache`, tag `profiles`) cu invalidare prin `revalidateTag("profiles")` la mutații; postările de profil și listele de urmăritori sunt paginate separat.
- Imagini AVIF/WebP, `minimumCacheTTL` 31 zile, `sizes` responsive, avatare lazy/async; `next.config.js` permite doar host-uri media cunoscute.
- Feed fără fetch `/api/users/get` la montare; comentarii agregate ca `commentsCount`; likes agregate ca `likesCount`/`likedByMe`; tracking vizualizări doar pe detaliu; DTO-uri de postare fără câmpuri interne.
- Indexuri `pg_trgm`/GIN pentru căutare (username/name/bio/content) și hashtag-uri; index parțial pentru postări programate; index compus pentru conversații; verificare guarded înainte de publicarea lazy.
- Monitorizare DB: `src/server/db/monitor.ts` + admin `/admin`/`/api/admin/db-monitor`; fără parametri, literali maskați; opțional `DB_MONITOR_LOG=true`.
- Polling conștient de vizibilitate (notificări 20s / thread 8s / conversații 15s), fără suprapunere de request-uri, pauză la tab ascuns.

### Securitate
- Rate limiting DB atomic: sign-in 20/15min (IP+handle) + 60/15min (IP), sign-up 10/oră (IP+handle) + 20/oră (IP), creare postare 20/oră, update/delete postare 60/10min, comentarii 30/10min, upload 60/oră, mesaje 60/10min, like-uri 120/10min, follow-uri 60/10min, blocări 60/10min, raportări 10/oră, vizualizări post/profil 300/10min; fail-closed 503; `429` cu `Retry-After`. IP-urile sunt citite din headere de platformă (`x-real-ip` / `x-vercel-forwarded-for`, fallback ultimul hop `x-forwarded-for`).
- CSRF: middleware respinge `Origin` diferit sau `Sec-Fetch-Site: cross-site` pe request-uri mutante `/api/*`.
- Autorizare server-side pe toate mutațiile + verificare proprietate/admin; vizitatorii au acces doar la citire pe conținut public (feed/post/profil/search/stories/trending/sugestii), iar rutele private/personale și toate mutațiile cer sesiune; DTO-uri explicite; gate pentru conturi private și blocări bidirecționale în citiri și mutații (inclusiv view tracking, profil posts/follow lists, mesagerie); self-report respins.
- Conturi: handle lowercase, unic, imutabil, validat server-side (`^[a-z0-9_.]{3,50}$`); email intern sintetic `<hex-handle>@nuvtra.local`; hook-urile Better Auth blochează schimbarea username/email/name; numele afișat se schimbă o dată/14 zile; conturile șterse nu pot crea sesiuni și pot fi restaurate din admin.
- Upload: MIME + dimensiune + magic bytes înainte de `put()` către Vercel Blob; re-encodare `sharp` cu limite dimensiuni/pixeli și strip metadate; blob-uri gestionate șterse la eliminare.
- Token-uri: răspunsurile JSON Better Auth sunt sanitizate (`token`, `session.token` eliminate); cookie-urile rămân HttpOnly; exportul de date nu include conturi/sesiuni/parole/token-uri.
- Headere cache: rutele private folosesc `private, no-store`; exportul folosește `no-store`; `robots.txt` dezactivează crawl-ul în afară de paginile publice de intrare/autentificare.

---

## Implementare (Vercel)

Producție: [https://nuvtra.vercel.app](https://nuvtra.vercel.app) pe Vercel Hobby.

```bash
pnpm dlx vercel login
pnpm dlx vercel link --project nuvtra
pnpm dlx vercel --prod
```

Variabile Vercel necesare: `POSTGRES_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `BLOB_READ_WRITE_TOKEN` (Blob), plus `GITHUB_TOKEN` pentru gate-ul de build. Opțional: `NEXT_PUBLIC_SITE_URL`, `ALLOWED_MEDIA_HOSTS`, `NEXT_PUBLIC_ANALYTICS_SRC`, `NEXT_PUBLIC_ANALYTICS_WEBSITE_ID`, `DB_MONITOR_LOG`. Pentru deploy automat gated, păstrați Ignore Build Step `node scripts/vercel-ignore-build.mjs` și secretul GitHub `VERCEL_DEPLOY_HOOK_URL`.

---

## Limitări cunoscute

- Interfața este în limba română.
- Raportările și blocările sunt doar prin API (fără butoane în UI); ciornele și postările programate se creează doar prin API (Creator Studio poate publica/publica acum, fixa și șterge).
- Email verification, resetare parolă și OAuth nu sunt implementate; conturile nu au email vizibil (login doar cu handle, email intern sintetic).
- Mesageria și notificările folosesc polling conștient de vizibilitate (8s thread / 15s conversații / 20s notificări), nu WebSocket/Realtime.
- Postările programate sunt publicate lazy la următoarea interogare (fără cron dedicat).
- Stories expirate sunt filtrate lazy (fără job de purge).
- Cache-ul de profil este bazat pe timp (60s) cu invalidare pe mutații; postările de profil și listele de urmăritori sunt paginate.
- Metricile monitorului DB sunt per instanță și se resetează la cold start.
- Verificarea utilizatorilor se face din `/admin` (fără flux self-service).
- Upload-urile sunt limitate la imagini ≤ 4MB (JPEG/PNG/GIF/WebP; input ≤ 8192×8192 / 40 MP, output max 2048px); fără video/audio.
- Notificările sunt doar în aplicație, cu sunet local Web Audio (fără email/push).
- Căutarea folosește `ILIKE` cu indexuri `pg_trgm`, nu full-text search.
- Ștergerea postărilor/conturilor este soft (`deleted_at`); restaurarea conturilor se face din `/admin`.
- Service worker-ul PWA cache-uiește doar asset-uri statice și oferă fallback offline pentru navigări/asset-uri; datele API nu sunt cache-uite offline, iar worker-ul este dezînregistrat în dezvoltare.
- Testele automate acoperă fluxurile critice API/UI/E2E, dar nu acoperă integral toate ramurile; comportamentul vizual/responsive/browser-only necesită verificare manuală/Playwright.

---

## Licență

Proiect open source sub **[MIT License](./LICENSE)**.

Copyright © 2026 Stefan Nasturas.

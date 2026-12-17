# NUVTRA Manual Testing Checklist

A complete manual QA checklist covering the current app surface, including the access-control, performance, and UX changes from commit `5f24393`.

> **Verification status (production API QA run, 2026-12-17):** items marked `[x]` (or with an *API ✓* note) were verified end-to-end against `https://nuvtra.vercel.app` via HTTP/API/DB on 2026-12-17. Mixed items keep `[ ]` with an explicit *API ✓ / UI pending* note. Pure visual/interaction items still need a real browser (Playwright in WSL/CI or manual QA). See **Production API QA Run** at the end for method, cleanup, and findings.

## Setup before testing

- [x] Create **3 accounts** (e.g. `alice`, `bob`, `carol`) in separate browser profiles/incognito windows; make `alice` admin via DB or `/admin` if needed. — *API ✓ 2026-12-17 (accounts created via sign-up API; admin role set via DB).*
- [x] Seed data: several posts (some with 1–4 images, `#hashtags`, `@mentions`), 25+ posts/comments/messages to exercise pagination, a story, a collection, and some follows/likes/notifications. — *API ✓ 2026-12-17 (seeded 12+ text posts, a 4-image post, 22 comments, 5 messages, stories, collections, follows/likes/notifications via API/DB).*
- [ ] Test on desktop (≥1024px) and mobile viewport, and in both light and dark themes.

## Authentication

- [x] Logged-out visit to `/feed`, `/search`, `/creator`, `/settings`, `/saved`, `/messages`, `/admin`, `/post/:id`, `/user/:id` redirects to `/sign-in?redirect=...`. — *API ✓ 2026-12-17 (all 10 routes returned 307 to `/sign-in?redirect=...`).*
- [x] Logged-in visit to `/sign-in` or `/sign-up` redirects to `/feed`. — *API ✓ 2026-12-17.*
- [ ] Sign-up: handle 3–50 chars `[A-Za-z0-9_.]`, invalid handle blocked by browser/validation, duplicate handle shows error, password <8 chars blocked, display name required, bio max 500, country select works. — *API ✓ 2026-12-17 for handle regex/length, duplicate handle (rejected 422), password <8 (400), bio max 500, location persistence; browser-side validation, empty-name UX (API falls back to handle), and country select UI pending.*
- [x] Handle is normalized to lowercase; signing in with different case still works. — *API ✓ 2026-12-17 (mixed-case sign-up stored lowercase; mixed-case sign-in works).*
- [x] Sign-in with wrong handle/password shows error; no account enumeration leak. — *API ✓ 2026-12-17 (wrong password and unknown handle return the same status/message).*
- [ ] Sign out returns to `/sign-in` and protected pages redirect. — *API ✓ 2026-12-17 sign-out revokes session (API 401, protected page 307); UI redirect to `/sign-in` pending.*
- [x] Session cookie is `HttpOnly`; auth API JSON responses do not contain `token`/session token. — *API ✓ 2026-12-17 (sign-up/sign-in cookies HttpOnly; JSON token fields stripped).*
- [x] Deleted account cannot sign in again (test after Settings → delete or admin delete). — *API/DB ✓ 2026-12-17 (self-delete and admin soft-delete block sign-in; admin restore re-enables).*
- [x] Rate limit: repeated failed sign-ins eventually return `429` with `Retry-After` (use a separate test env/IP if needed). — *API ✓ 2026-12-17 (21st failed sign-in returned 429 + Retry-After; test rate-limit rows cleaned up).*
- [x] Confirm intentionally missing features behave as absent: no email verification, no password reset, no OAuth buttons. — *API/source ✓ 2026-12-17 (auth pages HTML + route/source scan found none).*

## Feed & posting

- [ ] Create text post: empty text shows error; 5000 char limit enforced; post appears immediately in **Pentru tine** without reload. — *API ✓ 2026-12-17 (empty/5000 validation; immediate feed visibility via API); no-reload UI pending.*
- [ ] Upload images: 1–4 images work, 5th upload hidden/blocked with “Maximum 4 imagini”; remove an image before posting works; preview grid renders. — *API ✓ 2026-12-17 (4 media accepted, 5th rejected 400); upload picker/5th-image limit UI/preview/remove pending.*
- [x] Upload validation: non-image rejected, >4 MB rejected, renamed/spoofed image (e.g. text file as `.png`) rejected server-side, valid JPEG/PNG/GIF/WebP accepted. — *API ✓ 2026-12-17 (non-image MIME, >4 MB, spoofed `.png` all 400; JPEG/PNG/GIF/WebP accepted).*
- [ ] Post with `#hashtag` and `@mention` renders clickable links; hashtag link opens `/search?q=%23tag`; mention link opens the user profile. — *API ✓ 2026-12-17 (hashtags/mentions parsed lowercase, mention notifications, search by hashtag); link rendering/click navigation UI pending.*
- [ ] **Pentru tine** tab: ranked feed loads, “Sugerat pentru tine” badge appears where applicable, infinite scroll loads pages of 10 without duplicates, end message appears, error state shows “Reîncearcă” and retries. — *API ✓ 2026-12-17 (ranked feed, `suggested` flag, cursor pages of 10 without duplicates, `nextCursor: null` at end); infinite scroll/badge/error-retry UI pending.*
- [ ] **Urmărești** tab: shows only followed users’ posts (and own? verify intended), empty state when following nobody, pagination works, switching tabs resets feed correctly. — *API ✓ 2026-12-17 (following tab contains only followed authors — own posts excluded; empty list when following nobody; same cursor pagination); tab-switching/empty-state UI pending.*
- [ ] Post with no more data shows “Acestea au fost toate postările.” — *API ✓ 2026-12-17 (final page returns `nextCursor: null`); end-message UI pending.*
- [ ] Stories bar: create story requires image, caption max 300, story appears in bar, viewer modal shows author/caption/expiry, backdrop/close works; only author sees delete; delete removes story. — *API ✓ 2026-12-17 (image required, caption ≤300, story present in `/api/stories`, only author can delete, delete works); stories bar/modal UI pending.*
- [ ] Expired stories (>24h) disappear from `/api/stories` and the bar (can manipulate DB `expires_at`). — *API/DB ✓ 2026-12-17 (expired story excluded from `/api/stories` after setting `expires_at` in past); bar UI pending.*
- [ ] Trending topics: shows top hashtags with counts, clicking navigates to hashtag search; hidden when no topics. — *API ✓ 2026-12-17 (returns tag+count incl. seeded tag); click navigation/hidden-when-empty UI pending.*
- [ ] Follow suggestions: excludes self/already-followed, shows mutual or follower count, follow button removes suggestion and persists follow, verified badge/location render correctly. — *API ✓ 2026-12-17 (suggestions exclude self/followed, include mutual/followers/verified/location, followed account disappears); follow button/rendering UI pending.*

## Post interactions

- [ ] Like/unlike: optimistic count/icon update, duplicate rapid clicks blocked while in flight, state persists after refresh, unauthenticated user can’t like (button disabled). — *API ✓ 2026-12-17 (like persists, duplicate prevented, unauth 401); optimistic UI/disabled button pending.*
- [x] Unlike reverts count; re-like works. — *API/DB ✓ 2026-12-17 (unlike removes like/notification; re-like restores count/notification).*
- [ ] Comment button navigates to `/post/:id`; comment count is accurate and updates. — *API ✓ 2026-12-17 (comment count/pagination via API); button navigation/optimistic count UI pending.*
- [ ] Save/unsave: optimistic bookmark state, persists after refresh; on `/saved`, unsaving removes the post. — *API ✓ 2026-12-17 (save/unsave persists; saved list reflects state); optimistic UI/unsave-removal UI pending.*
- [ ] Share: native share if supported, otherwise copies `/post/:id` link and shows “Copiat!”; fallback prompt appears if clipboard/share fails.
- [ ] Collection select appears on saved posts only when collections exist; adding shows “Adăugat în colecție” and increments collection count. — *API ✓ 2026-12-17 (add increments count, duplicate idempotent); selector/feedback UI pending.*
- [ ] Own post actions only visible on own posts: edit modal saves (empty/5000 validation), pin/unpin toggles `📌 Fixat`, only one pinned post per author (pinning a second unpins the first), delete confirmation removes post. — *API ✓ 2026-12-17 (edit validation, owner-only, pin/unpin single-pin rule, delete); modal/confirm UI pending.*
- [ ] Pinned post appears first on own profile; deleting from `/post/:id` redirects to `/feed`. — *API ✓ 2026-12-17 (pinned post returned first by profile posts API); delete-redirect UI pending.*
- [ ] Other users see no edit/pin/delete buttons and cannot mutate via API (`404`/`403`). — *API ✓ 2026-12-17 (non-owner edit/pin/delete/publish return 404); hidden action buttons UI pending.*

## Post detail & comments

- [x] `/post/:id` loads post, comments (first 20), and tracks one view per viewer; refreshing/different users stay deduplicated; own views not counted in analytics. — *API/DB ✓ 2026-12-17.*
- [ ] Invalid/deleted/moderated/nonexistent post id: check expected UX (currently may render blank — note if this should show a 404/error). — *API ✓ 2026-12-17 (nonexistent/hidden/deleted posts return 404 via API); rendered page UX pending.*
- [ ] Create comment: blank blocked, >1000 blocked, mention triggers notification/link, success reloads and shows comment. — *API ✓ 2026-12-17 (blank/>1000 rejected, mention notification created); link rendering/reload UX pending.*
- [ ] Comment timestamps format correctly in Romanian (acum X minute/ore/zile, date).
- [ ] Delete own comment (confirm dialog) removes it; delete button absent for others; API rejects deleting others’ comments. — *API ✓ 2026-12-17 (own comment delete works, other user's comment 404); confirm dialog/button visibility UI pending.*
- [ ] “Încarcă mai multe comentarii” paginates older comments without duplicates. — *API ✓ 2026-12-17 (22 comments paginated 20+2 via cursor without duplicates); load-more button UI pending.*

## Search

- [ ] Typing searches after ~350ms debounce; clearing query clears results and shows prompt. — *UI-only (source shows a 350ms debounce).*
- [ ] Users and posts sections return case-insensitive matches; no-results messages appear. — *API ✓ 2026-12-17 (case-insensitive user/post search, empty arrays on no match); no-results copy UI pending.*
- [x] Special characters `%`/`_` are treated literally, not wildcards. — *API ✓ 2026-12-17 (`%` search only returned posts containing `%`; `_` query did not act as wildcard).*
- [ ] “Mai mulți utilizatori” / “Mai multe postări” cursor pagination loads more without duplicates. — *API ✓ 2026-12-17 (users and posts cursor pagination returned all pages without duplicates); UI load-more buttons pending.*
- [ ] Hashtag/mention links and Trending topics open search with the query prefilled.
- [ ] Private accounts/blocked users’ posts do not appear in results; existing user cards still show verified/bio/location. — *API ✓ 2026-12-17 (private/blocked authors' posts excluded; user search items include verified/bio/location); card rendering UI pending.*

## User profiles & follows

- [ ] Profile loads via `/user/:id` and via `/user/:username`; shows avatar, display name, handle, verified badge, location/country, bio, joined date, follower/following counts. — *API ✓ 2026-12-17 (`/user/:id` and `/user/:username` return 200; API returns avatar/name/handle/verified/location/bio/counts); visual layout UI pending.*
- [ ] Own profile shows edit-profile link and no follow/message buttons.
- [x] Follow/unfollow toggles correctly, persists on reload, updates follower counts after cache refresh; self-follow impossible. — *API/DB ✓ 2026-12-17 (follow/duplicate/unfollow persist, counts update, self-follow 400).*
- [ ] Followers/Following modals: open, load lists, paginate with “Încarcă mai mult”, click user navigates and closes, Escape/backdrop/close button work, body scroll locked. — *API ✓ 2026-12-17 (followers/following APIs paginate without duplicates); modals/scroll-lock/Escape UI pending.*
- [ ] Private profile: non-follower sees “Cont privat”, no posts, follow lists show private message; after following, posts/lists become visible; unfollowing hides again. — *API ✓ 2026-12-17 (private profile hides posts, lists, stories and post detail from non-followers; following reveals, unfollowing hides); “Cont privat” UI pending.*
- [ ] Profile posts pagination “Încarcă mai multe postări” works without duplicates; empty state. — *API ✓ 2026-12-17 (profile posts paginate without duplicates; empty profile returns `[]`); load-more button/empty copy UI pending.*
- [x] Profile view tracked once per viewer (not self) and shows in Creator analytics. — *API/DB ✓ 2026-12-17 (deduped per viewer, self not tracked, reflected in creator `profileViews`).*
- [ ] “Trimite mesaj” opens `/messages?userId=...` with correct thread selected. — *API ✓ 2026-12-17 (thread data by `userId` works); UI navigation pending.*

## Settings

- [ ] Settings loads current avatar, handle (read-only), name, country, bio, privacy toggle, follower/following counts. — *API ✓ 2026-12-17 (self profile API returns avatar/handle/name/location/bio/privacy/counts); settings page rendering/preview pending.*
- [x] Name: empty rejected, >80 rejected; change allowed once, then read-only with next-allowed date (test second update via API too). — *API ✓ 2026-12-17 (empty/>80 400; first change allowed; second 429 with `nextAllowedAt`; username/email immutable).*
- [ ] Bio max 500, country select persists, avatar upload previews and saves. — *API ✓ 2026-12-17 (bio 500 vs 501, location persists, avatar save + old blob cleanup); upload preview UI pending.*
- [x] Privacy toggle saves `isPrivate`; profile switches to private behavior, and back. — *API ✓ 2026-12-17.*
- [ ] Save redirects to `/feed` and navbar avatar/name update. — *UI-only (source calls `router.push("/feed")`).*
- [x] Export downloads `nuvtra-export-<username>.json` containing own profile/posts/content but **no password hash, accounts, sessions, or tokens**. — *API/HTTP ✓ 2026-12-17 (Content-Disposition filename, JSON includes profile/posts/content, no password/accounts/sessions/tokens, `Cache-Control: no-store`).*
- [ ] Delete account confirm → signs out, redirects to `/sign-in`, cannot log in again, posts/profile disappear from feeds/search; admin can restore it. — *API/DB ✓ 2026-12-17 (self-delete & admin soft-delete revoke sessions, block sign-in, hide posts/profile; admin restore works); confirm/redirect UI pending.*

## Creator Studio (`/creator`)

- [x] Totals cards match DB (followers, profile views, post views, likes, comments, bookmarks, published/draft/scheduled counts, engagement rate). — *API/DB ✓ 2026-12-17 (all totals + engagement rate matched SQL).*
- [ ] 14-day growth charts render 3 metrics with hover tooltips and date range labels. — *API ✓ 2026-12-17 (14 days × 3 metrics returned); charts/tooltips UI pending.*
- [ ] Per-post list shows status label (Publicat/Ciornă/Programat), scheduled time, pinned badge, metrics, and links to post. — *API ✓ 2026-12-17 (status/pinned/scheduledAt/metrics returned); visual labels/links pending.*
- [x] “Publică acum” works for draft/scheduled posts and moves them to published/feed. — *API/DB ✓ 2026-12-17 (draft published immediately; due scheduled post lazily published when feed queried).*
- [ ] Pin/unpin and delete post actions work from dashboard; empty state displays correctly. — *API ✓ 2026-12-17 (pin/unpin/delete via API); dashboard buttons/empty state UI pending.*

## Messages

- [ ] `/messages`: conversation list with last message, unread badge, verified/location; selecting conversation shows thread + partner header. — *API ✓ 2026-12-17 (conversation list has lastMessage/unread/verified/location); UI layout pending.*
- [ ] Sending: disabled when empty, max 2000, emoji picker appends, optimistic append, failure shows error. — *API ✓ 2026-12-17 (empty/>2000 rejected); picker/optimistic/error UI pending.*
- [ ] Opening thread marks incoming messages read and clears unread badge; 8s polling picks up new messages while tab visible and pauses when hidden. — *API ✓ 2026-12-17 (opening thread marks incoming read & clears unread MESSAGE notification); 8s polling/visibility pause UI pending (source has visibility-aware polling).*
- [ ] Older messages load via up-arrow/cursor without duplicates. — *API ✓ 2026-12-17 (cursor pagination 2-per-page over 5 messages, no duplicates); up-arrow UI pending.*
- [ ] Opening from profile/notification selects correct user even with no prior conversation. — *API supports `userId` thread fetch; UI selection pending.*
- [ ] Desktop `lg+` floating messages panel from navbar: toggles open/close, list/thread switch, unread dot, notification click opens target thread.
- [ ] Mobile messages page back button returns to conversation list; bottom nav shows message dot for unread.
- [ ] Message notification: recipient gets one unread MESSAGE notification per sender/thread (no spam duplicates), notification sound plays once after user interaction, blocked/private rules prevent messaging. — *API ✓ 2026-12-17 one unread MESSAGE notification per sender/thread (fresh after read), blocked recipients get 403; observed private accounts can still be messaged via API (201) — confirm intended; sound UI pending.*

## Notifications

- [x] Generate each type: LIKE, COMMENT, FOLLOW, MENTION (post/comment), MESSAGE. — *API/DB ✓ 2026-12-17 (all five types present).*
- [x] Duplicate active like/follow does not create duplicates. — *API/DB ✓ 2026-12-17.*
- [x] Unliking/unfollowing removes the corresponding notification; re-liking/re-following creates a fresh one. — *API/DB ✓ 2026-12-17.*
- [ ] Unread dot appears in navbar; panel lists notifications with icon, message, timestamp; unread styling. — *API ✓ 2026-12-17 (unread list returns type/message/timestamp/isRead/creator); unread dot/panel styling UI pending.*
- [ ] Clicking notification marks it read and navigates correctly (LIKE/COMMENT/MENTION → post, FOLLOW → profile, MESSAGE → messages panel/page). — *API ✓ 2026-12-17 (mark-read owner-only, persists); click navigation UI pending.*
- [x] “Marchează toate citite” clears unread dot/state; persists on reload. — *API ✓ 2026-12-17 (mark-all-read clears list and stays empty).*
- [ ] 20s polling refreshes notifications; opening panel/menu triggers refresh; failed fetch keeps previous list. — *UI-only (source has 20s visibility-aware polling).*
- [ ] Mobile hamburger drawer shows notifications panel and theme/logout.

## Saved posts & collections

- [ ] `/saved` “Toate salvate” lists saved posts with infinite scroll. — *API ✓ 2026-12-17 (saved list + cursor pagination without duplicates); infinite scroll UI pending.*
- [x] Create collection: empty name blocked, duplicate name rejected, name length validated, new collection appears with count. — *API ✓ 2026-12-17 (empty/whitespace 400, >50 400, duplicate 409, `itemCount: 0`).*
- [ ] Selecting a collection filters to its posts; empty collection shows “Această colecție este goală.” — *API ✓ 2026-12-17 (collection posts filter; empty collection returns `[]`); empty copy UI pending.*
- [ ] Add post to collection via post-card dropdown; count updates; duplicate add is idempotent. — *API ✓ 2026-12-17 (count increments, duplicate add idempotent); dropdown UI pending.*
- [ ] Delete collection with confirmation removes collection only, not posts/saved state. — *API ✓ 2026-12-17 (delete removes collection only; posts remain); confirm dialog UI pending.*
- [x] Another user cannot view/delete/modify your collections via API. — *API ✓ 2026-12-17 (other user view/add/remove/delete all 404).*

## Admin dashboard (`/admin`)

- [ ] Non-admin sees access denied error and no navbar admin link; admin sees nav link and dashboard. — *API ✓ 2026-12-17 (non-admin 403, admin 200); navbar link/access-denied UI pending.*
- [x] Stats cards (users, posts, comments, open/total reports, blocks) match DB. — *API/DB ✓ 2026-12-17.*
- [x] Reports queue shows type, status, reporter, reason/details, target preview, target moderation state. — *API ✓ 2026-12-17.*
- [x] Hide content → post/comment disappears from feeds/search/detail/comments; Restore makes it visible again. — *API ✓ 2026-12-17.*
- [x] Mark reviewed / dismiss updates report status and open-report count. — *API ✓ 2026-12-17.*
- [ ] Users section: verify/unverify badge appears across posts/profile/search/comments/messages; promote/demote admin works; self-demotion is blocked; delete account soft-deletes and revokes sessions; restore works. — *API ✓ 2026-12-17 (verify/unverify data, promote/demote admin, self-demotion/self-delete 400, soft-delete revokes sessions, restore works); badge rendering across screens pending.*
- [ ] Refresh button reloads data; DB monitor shows operation counts and normalized queries with no parameter values/literals leaked. — *API ✓ 2026-12-17 (db-monitor counts/normalized queries; no password/email/marker literals in payload); refresh button/UI pending.*

## Safety, privacy & access control (regression focus from latest commit)

- [ ] Private-account gating enforced consistently on UI and APIs: feed, search, post detail, comments list/create, likes, follows, saves, collections, stories, profile posts, view tracking, messaging. — *API ✓ 2026-12-17 for feed/search/post detail/comments/likes/saves/collections/stories/profile posts/post views; gaps observed: profile-view tracking not private-gated and private accounts could receive messages from non-followers — both fixed in repo (pending deploy; tests added); UI pending.*
- [ ] Hidden/removed moderated content excluded everywhere; returned DTOs do not leak emails, roles, drafts, notifications, or other private fields. — *API ✓ 2026-12-17 hidden/removed content excluded, drafts hidden from others, no emails/roles/passwords/tokens/session data in DTOs; minor: post DTOs exposed internal `deletedAt`/`moderationStatus` (and `status`/`scheduledAt`) — fixed in repo, post DTOs now strip these fields (pending deploy).*
- [ ] Report API works for POST/COMMENT/USER (unique per reporter/target, self-report rules, reason/details limits) — note there is currently no report button in the UI, so test via API/console. — *API ✓ 2026-12-17 POST/COMMENT/USER reports, duplicate 409, reason/details limits 400, missing target 404; observed self-report allowed (201) — fixed in repo (self-reports now return 400, pending deploy); no report UI confirmed.*
- [x] Block API works (block/unblock/list, no self-block) and blocked users are hidden from feeds, suggestions, messages, interactions — note there is currently no block button in the UI, so test via API/console. — *API ✓ 2026-12-17 (self-block 400; blocked hidden from feed/search/profile/interactions/suggestions/messages; unblock restores; no block UI confirmed).*
- [x] CSRF: cross-site `Origin` or `Sec-Fetch-Site: cross-site` on mutating `/api/*` returns `403`; same-origin requests succeed. — *API ✓ 2026-12-17.*
- [x] Unauthenticated API calls return `401`; non-owner mutations return `404`/`403`. — *API ✓ 2026-12-17.*
- [ ] Rate limits enforce `429` + `Retry-After` for posting, comments, uploads, messages, likes, follows, blocks, reports, views (test carefully in a disposable environment). — *API partial ✓ 2026-12-17: sign-in (20/15 min) and post creation (20/hr) verified returning 429 + Retry-After; other scopes use the same DB limiter and are covered by integration tests but were not individually exhausted on production.*
- [x] Upload hardening: MIME allow-list, 4 MB max, magic-byte validation, resize >2048px, EXIF/GPS stripped, oversized pixel dimensions rejected, old blobs cleaned up when media/avatar is replaced/deleted. — *API ✓ 2026-12-17 (MIME, >4 MB, magic-byte spoof, >8192px rejected; 3000×1500→2048×1024; EXIF marker stripped; owned blobs deleted on post delete/avatar clear — one blob took >1.5s to disappear but all were gone by run end).*

## UX, responsive & PWA

- [ ] Desktop right-hand icon navbar works (tooltips, active navigation, admin link only for admin).
- [ ] Mobile bottom nav + hamburger drawer work; overlays lock body scroll, close on backdrop/Escape; no horizontal overflow.
- [ ] Theme toggle persists light/dark across reloads and applies correctly on auth pages and app pages.
- [ ] Route loading skeletons appear on slow navigation; error boundaries render on forced failures (`/`, `/user/:id`, `/post/:id`). — *Source check ✓ (loading/error files exist for `/`, user, post); runtime UI pending.*
- [ ] Keyboard/accessibility spot-check: icon buttons have labels, modals are dialogs with aria-modal, focus/escape behavior acceptable. — *Source uses Radix Dialog / `aria-modal`; runtime UI pending.*
- [ ] PWA: service worker registers, manifest/theme colors/icons work, install prompt/offline shell behavior checked if supported. — *HTTP ✓ 2026-12-17 manifest/sw.js/icons served + registration code present; install prompt/offline shell UI pending.*
- [ ] All UI copy is Romanian and shows sensible errors for network/API failures. — *UI-only (source strings are Romanian).*

## Known limitations to confirm as “not implemented” (don’t file as bugs)

- [x] No UI for creating drafts/scheduled posts (API supports `status` + `scheduledAt`); lazy publishing occurs when feeds/search/detail/creator queries run. — *API/source ✓ 2026-12-17 (draft/scheduled via API; due scheduled lazily published on feed query; no draft/scheduled creation UI in source).*
- [x] No UI for reporting or blocking (API-only right now). — *Source/API ✓ 2026-12-17 (no reports/blocks UI refs; APIs tested).*
- [x] No email verification, password reset, OAuth, email/push notifications, video/audio uploads, full-text search, or real-time WebSockets (polling only). — *Route/source scan ✓ 2026-12-17 (email+password auth routes only; image-only upload allow-list; polling utilities present; no WebSocket/email-provider code).*
- [x] Admin DB monitor is per-instance and resets on cold starts. — *Source ✓ 2026-12-17 (in-memory global monitor state).*


## Production API QA Run — 2026-12-17

**Method:** A disposable automated script exercised `https://nuvtra.vercel.app` over HTTP using the deployed Next.js API routes plus direct SQL verification against the production Neon database. Five temporary `e2e_qa_*` accounts were created (one promoted to admin via DB) with seeded posts (incl. a 4-image post, hashtags/mentions, draft + scheduled), 22 comments, 5 messages, stories, collections, reports, blocks, follows, likes, notifications, private-account and blocked-account scenarios, and rate-limit checks. All temporary accounts, posts, sessions and rate-limit buckets were removed afterward (DB back to 2 real users / 0 test rows; all uploaded test blobs removed).

**Result:** 147 automated assertions, 141 passed initially; the 6 failures were triaged as:
- 4 test-script assertion mistakes (duplicate handle correctly rejected with `422`; like fields are `likesCount`/`likedByMe`, not `likeSummary`; search marker matched 13 posts incl. the main post, unique across pages; following-tab-empty was tested with a user who followed `alice` — re-verified `{ posts: [], nextCursor: null }` with a fresh user).
- 1 timing observation: one deleted blob URL still returned `200` 1.5 s after deletion, but all test blobs were confirmed gone at run end (eventual consistency).
- 1 minor finding: post DTOs expose internal `deletedAt`/`moderationStatus` fields.

**Findings / follow-ups (all fixed in repo except blob timing — pending production deploy/retest):**
1. **DTO overexposure (minor):** feed/post-detail/search post payloads included `deletedAt` and `moderationStatus` (and `status`/`scheduledAt`). **Fixed:** `withPostMeta` now strips these internal fields from post DTOs. No emails, roles, passwords, tokens, sessions, drafts-to-others, or notifications leaked in checked endpoints.
2. **Private profile view tracking:** `POST /api/profile/view` returned `{ tracked: true }` for a non-follower viewing a private profile; post views are correctly gated (`404`). **Fixed:** profile views return `{ tracked: false }` until the viewer follows a private account.
3. **Messaging to private accounts:** only blocks prevented messaging (`403`); a non-follower could message a private account (`201`). **Fixed:** non-followers messaging a private account now get `403`; followers can still message.
4. **Self-reporting:** `POST /api/reports` accepted reporting your own post/user (`201`). **Fixed:** self-reports now return `400` (`"You cannot report your own content"`).
5. **Robots/sitemap (earlier check):** `/robots.txt` and `/sitemap.xml` redirected to `/sign-in`. **Fixed:** added Next metadata routes (`src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/site-url.ts`) and allow-listed both paths in middleware; robots allows only public entry/auth pages and points to the sitemap.
6. **Blob cleanup timing:** deletion calls succeed and blobs disappear, but one URL was still reachable ~1.5 s post-delete (CDN/eventual propagation). No action needed unless immediate revocation is required.

**Regression coverage added:** integration tests for private profile-view gating, private-account DM gating, self-report rejection, and stripped post DTO fields; unit test for crawler file routes. Local verification: 25/25 unit tests and 16/16 targeted integration tests passed (access-control, safety, creator). Targeted integration runs created no leftover rows (DB verified 2 real users / 0 test users); `tsc` only reports the pre-existing missing `sharp` types in this Termux install; lint passes on changed files.

**Still UI-only (needs Playwright in WSL/CI or manual QA):** viewport/responsive layouts, light/dark themes, infinite scroll + optimistic UI + modals/dialogs/preview grids, clipboard/native share, search debounce/prompt, client-side redirects/toasts/error states, desktop floating messages panel, mobile nav/drawer/back buttons, notification dots/sound/polling intervals, loading/error boundary runtime, keyboard/a11y, PWA install/offline shell, and visual badge/copy checks.

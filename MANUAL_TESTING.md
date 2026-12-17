# NUVTRA Manual Testing Checklist

A complete manual QA checklist covering the current app surface, including the access-control, performance, and UX changes from commit `5f24393`.

## Setup before testing

- [ ] Create **3 accounts** (e.g. `alice`, `bob`, `carol`) in separate browser profiles/incognito windows; make `alice` admin via DB or `/admin` if needed.
- [ ] Seed data: several posts (some with 1–4 images, `#hashtags`, `@mentions`), 25+ posts/comments/messages to exercise pagination, a story, a collection, and some follows/likes/notifications.
- [ ] Test on desktop (≥1024px) and mobile viewport, and in both light and dark themes.

## Authentication

- [ ] Logged-out visit to `/feed`, `/search`, `/creator`, `/settings`, `/saved`, `/messages`, `/admin`, `/post/:id`, `/user/:id` redirects to `/sign-in?redirect=...`.
- [ ] Logged-in visit to `/sign-in` or `/sign-up` redirects to `/feed`.
- [ ] Sign-up: handle 3–50 chars `[A-Za-z0-9_.]`, invalid handle blocked by browser/validation, duplicate handle shows error, password <8 chars blocked, display name required, bio max 500, country select works.
- [ ] Handle is normalized to lowercase; signing in with different case still works.
- [ ] Sign-in with wrong handle/password shows error; no account enumeration leak.
- [ ] Sign out returns to `/sign-in` and protected pages redirect.
- [ ] Session cookie is `HttpOnly`; auth API JSON responses do not contain `token`/session token.
- [ ] Deleted account cannot sign in again (test after Settings → delete or admin delete).
- [ ] Rate limit: repeated failed sign-ins eventually return `429` with `Retry-After` (use a separate test env/IP if needed).
- [ ] Confirm intentionally missing features behave as absent: no email verification, no password reset, no OAuth buttons.

## Feed & posting

- [ ] Create text post: empty text shows error; 5000 char limit enforced; post appears immediately in **Pentru tine** without reload.
- [ ] Upload images: 1–4 images work, 5th upload hidden/blocked with “Maximum 4 imagini”; remove an image before posting works; preview grid renders.
- [ ] Upload validation: non-image rejected, >4 MB rejected, renamed/spoofed image (e.g. text file as `.png`) rejected server-side, valid JPEG/PNG/GIF/WebP accepted.
- [ ] Post with `#hashtag` and `@mention` renders clickable links; hashtag link opens `/search?q=%23tag`; mention link opens the user profile.
- [ ] **Pentru tine** tab: ranked feed loads, “Sugerat pentru tine” badge appears where applicable, infinite scroll loads pages of 10 without duplicates, end message appears, error state shows “Reîncearcă” and retries.
- [ ] **Urmărești** tab: shows only followed users’ posts (and own? verify intended), empty state when following nobody, pagination works, switching tabs resets feed correctly.
- [ ] Post with no more data shows “Acestea au fost toate postările.”
- [ ] Stories bar: create story requires image, caption max 300, story appears in bar, viewer modal shows author/caption/expiry, backdrop/close works; only author sees delete; delete removes story.
- [ ] Expired stories (>24h) disappear from `/api/stories` and the bar (can manipulate DB `expires_at`).
- [ ] Trending topics: shows top hashtags with counts, clicking navigates to hashtag search; hidden when no topics.
- [ ] Follow suggestions: excludes self/already-followed, shows mutual or follower count, follow button removes suggestion and persists follow, verified badge/location render correctly.

## Post interactions

- [ ] Like/unlike: optimistic count/icon update, duplicate rapid clicks blocked while in flight, state persists after refresh, unauthenticated user can’t like (button disabled).
- [ ] Unlike reverts count; re-like works.
- [ ] Comment button navigates to `/post/:id`; comment count is accurate and updates.
- [ ] Save/unsave: optimistic bookmark state, persists after refresh; on `/saved`, unsaving removes the post.
- [ ] Share: native share if supported, otherwise copies `/post/:id` link and shows “Copiat!”; fallback prompt appears if clipboard/share fails.
- [ ] Collection select appears on saved posts only when collections exist; adding shows “Adăugat în colecție” and increments collection count.
- [ ] Own post actions only visible on own posts: edit modal saves (empty/5000 validation), pin/unpin toggles `📌 Fixat`, only one pinned post per author (pinning a second unpins the first), delete confirmation removes post.
- [ ] Pinned post appears first on own profile; deleting from `/post/:id` redirects to `/feed`.
- [ ] Other users see no edit/pin/delete buttons and cannot mutate via API (`404`/`403`).

## Post detail & comments

- [ ] `/post/:id` loads post, comments (first 20), and tracks one view per viewer; refreshing/different users stay deduplicated; own views not counted in analytics.
- [ ] Invalid/deleted/moderated/nonexistent post id: check expected UX (currently may render blank — note if this should show a 404/error).
- [ ] Create comment: blank blocked, >1000 blocked, mention triggers notification/link, success reloads and shows comment.
- [ ] Comment timestamps format correctly in Romanian (acum X minute/ore/zile, date).
- [ ] Delete own comment (confirm dialog) removes it; delete button absent for others; API rejects deleting others’ comments.
- [ ] “Încarcă mai multe comentarii” paginates older comments without duplicates.

## Search

- [ ] Typing searches after ~350ms debounce; clearing query clears results and shows prompt.
- [ ] Users and posts sections return case-insensitive matches; no-results messages appear.
- [ ] Special characters `%`/`_` are treated literally, not wildcards.
- [ ] “Mai mulți utilizatori” / “Mai multe postări” cursor pagination loads more without duplicates.
- [ ] Hashtag/mention links and Trending topics open search with the query prefilled.
- [ ] Private accounts/blocked users’ posts do not appear in results; existing user cards still show verified/bio/location.

## User profiles & follows

- [ ] Profile loads via `/user/:id` and via `/user/:username`; shows avatar, display name, handle, verified badge, location/country, bio, joined date, follower/following counts.
- [ ] Own profile shows edit-profile link and no follow/message buttons.
- [ ] Follow/unfollow toggles correctly, persists on reload, updates follower counts after cache refresh; self-follow impossible.
- [ ] Followers/Following modals: open, load lists, paginate with “Încarcă mai mult”, click user navigates and closes, Escape/backdrop/close button work, body scroll locked.
- [ ] Private profile: non-follower sees “Cont privat”, no posts, follow lists show private message; after following, posts/lists become visible; unfollowing hides again.
- [ ] Profile posts pagination “Încarcă mai multe postări” works without duplicates; empty state.
- [ ] Profile view tracked once per viewer (not self) and shows in Creator analytics.
- [ ] “Trimite mesaj” opens `/messages?userId=...` with correct thread selected.

## Settings

- [ ] Settings loads current avatar, handle (read-only), name, country, bio, privacy toggle, follower/following counts.
- [ ] Name: empty rejected, >80 rejected; change allowed once, then read-only with next-allowed date (test second update via API too).
- [ ] Bio max 500, country select persists, avatar upload previews and saves.
- [ ] Privacy toggle saves `isPrivate`; profile switches to private behavior, and back.
- [ ] Save redirects to `/feed` and navbar avatar/name update.
- [ ] Export downloads `nuvtra-export-<username>.json` containing own profile/posts/content but **no password hash, accounts, sessions, or tokens**.
- [ ] Delete account confirm → signs out, redirects to `/sign-in`, cannot log in again, posts/profile disappear from feeds/search; admin can restore it.

## Creator Studio (`/creator`)

- [ ] Totals cards match DB (followers, profile views, post views, likes, comments, bookmarks, published/draft/scheduled counts, engagement rate).
- [ ] 14-day growth charts render 3 metrics with hover tooltips and date range labels.
- [ ] Per-post list shows status label (Publicat/Ciornă/Programat), scheduled time, pinned badge, metrics, and links to post.
- [ ] “Publică acum” works for draft/scheduled posts and moves them to published/feed.
- [ ] Pin/unpin and delete post actions work from dashboard; empty state displays correctly.

## Messages

- [ ] `/messages`: conversation list with last message, unread badge, verified/location; selecting conversation shows thread + partner header.
- [ ] Sending: disabled when empty, max 2000, emoji picker appends, optimistic append, failure shows error.
- [ ] Opening thread marks incoming messages read and clears unread badge; 8s polling picks up new messages while tab visible and pauses when hidden.
- [ ] Older messages load via up-arrow/cursor without duplicates.
- [ ] Opening from profile/notification selects correct user even with no prior conversation.
- [ ] Desktop `lg+` floating messages panel from navbar: toggles open/close, list/thread switch, unread dot, notification click opens target thread.
- [ ] Mobile messages page back button returns to conversation list; bottom nav shows message dot for unread.
- [ ] Message notification: recipient gets one unread MESSAGE notification per sender/thread (no spam duplicates), notification sound plays once after user interaction, blocked/private rules prevent messaging.

## Notifications

- [ ] Generate each type: LIKE, COMMENT, FOLLOW, MENTION (post/comment), MESSAGE.
- [ ] Duplicate active like/follow does not create duplicates.
- [ ] Unliking/unfollowing removes the corresponding notification; re-liking/re-following creates a fresh one.
- [ ] Unread dot appears in navbar; panel lists notifications with icon, message, timestamp; unread styling.
- [ ] Clicking notification marks it read and navigates correctly (LIKE/COMMENT/MENTION → post, FOLLOW → profile, MESSAGE → messages panel/page).
- [ ] “Marchează toate citite” clears unread dot/state; persists on reload.
- [ ] 20s polling refreshes notifications; opening panel/menu triggers refresh; failed fetch keeps previous list.
- [ ] Mobile hamburger drawer shows notifications panel and theme/logout.

## Saved posts & collections

- [ ] `/saved` “Toate salvate” lists saved posts with infinite scroll.
- [ ] Create collection: empty name blocked, duplicate name rejected, name length validated, new collection appears with count.
- [ ] Selecting a collection filters to its posts; empty collection shows “Această colecție este goală.”
- [ ] Add post to collection via post-card dropdown; count updates; duplicate add is idempotent.
- [ ] Delete collection with confirmation removes collection only, not posts/saved state.
- [ ] Another user cannot view/delete/modify your collections via API.

## Admin dashboard (`/admin`)

- [ ] Non-admin sees access denied error and no navbar admin link; admin sees nav link and dashboard.
- [ ] Stats cards (users, posts, comments, open/total reports, blocks) match DB.
- [ ] Reports queue shows type, status, reporter, reason/details, target preview, target moderation state.
- [ ] Hide content → post/comment disappears from feeds/search/detail/comments; Restore makes it visible again.
- [ ] Mark reviewed / dismiss updates report status and open-report count.
- [ ] Users section: verify/unverify badge appears across posts/profile/search/comments/messages; promote/demote admin works; self-demotion is blocked; delete account soft-deletes and revokes sessions; restore works.
- [ ] Refresh button reloads data; DB monitor shows operation counts and normalized queries with no parameter values/literals leaked.

## Safety, privacy & access control (regression focus from latest commit)

- [ ] Private-account gating enforced consistently on UI and APIs: feed, search, post detail, comments list/create, likes, follows, saves, collections, stories, profile posts, view tracking, messaging.
- [ ] Hidden/removed moderated content excluded everywhere; returned DTOs do not leak emails, roles, drafts, notifications, or other private fields.
- [ ] Report API works for POST/COMMENT/USER (unique per reporter/target, self-report rules, reason/details limits) — note there is currently no report button in the UI, so test via API/console.
- [ ] Block API works (block/unblock/list, no self-block) and blocked users are hidden from feeds, suggestions, messages, interactions — note there is currently no block button in the UI, so test via API/console.
- [ ] CSRF: cross-site `Origin` or `Sec-Fetch-Site: cross-site` on mutating `/api/*` returns `403`; same-origin requests succeed.
- [ ] Unauthenticated API calls return `401`; non-owner mutations return `404`/`403`.
- [ ] Rate limits enforce `429` + `Retry-After` for posting, comments, uploads, messages, likes, follows, blocks, reports, views (test carefully in a disposable environment).
- [ ] Upload hardening: MIME allow-list, 4 MB max, magic-byte validation, resize >2048px, EXIF/GPS stripped, oversized pixel dimensions rejected, old blobs cleaned up when media/avatar is replaced/deleted.

## UX, responsive & PWA

- [ ] Desktop right-hand icon navbar works (tooltips, active navigation, admin link only for admin).
- [ ] Mobile bottom nav + hamburger drawer work; overlays lock body scroll, close on backdrop/Escape; no horizontal overflow.
- [ ] Theme toggle persists light/dark across reloads and applies correctly on auth pages and app pages.
- [ ] Route loading skeletons appear on slow navigation; error boundaries render on forced failures (`/`, `/user/:id`, `/post/:id`).
- [ ] Keyboard/accessibility spot-check: icon buttons have labels, modals are dialogs with aria-modal, focus/escape behavior acceptable.
- [ ] PWA: service worker registers, manifest/theme colors/icons work, install prompt/offline shell behavior checked if supported.
- [ ] All UI copy is Romanian and shows sensible errors for network/API failures.

## Known limitations to confirm as “not implemented” (don’t file as bugs)

- [ ] No UI for creating drafts/scheduled posts (API supports `status` + `scheduledAt`); lazy publishing occurs when feeds/search/detail/creator queries run.
- [ ] No UI for reporting or blocking (API-only right now).
- [ ] No email verification, password reset, OAuth, email/push notifications, video/audio uploads, full-text search, or real-time WebSockets (polling only).
- [ ] Admin DB monitor is per-instance and resets on cold starts.

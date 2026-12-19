import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import postgres from "postgres";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

type TestAccount = {
  id: string;
  email: string;
  username: string;
  password: string;
};

async function signUp(context: BrowserContext, label: string): Promise<TestAccount> {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  const email = `e2e_${label}_${suffix}@example.com`;
  const username = `e2e_${label}_${suffix}`;
  const password = "TestPassword123!";
  const res = await context.request.post(`${BASE_URL}/api/auth/sign-up/email`, {
    headers: { Origin: BASE_URL },
    data: { email, password, name: username, username },
  });
  expect(res.ok()).toBeTruthy();
  const data = (await res.json()) as { user: { id: string } };
  return { id: data.user.id, email, username, password };
}

async function newContext(
  browser: Browser,
  options?: Parameters<Browser["newContext"]>[0],
): Promise<BrowserContext> {
  const context = await browser.newContext(options);
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE_URL)) {
      return route.continue();
    }
    return route.abort();
  });
  return context;
}

async function createPostViaApi(
  page: Page,
  content: string,
): Promise<string> {
  const res = await page.request.post(`${BASE_URL}/api/posts/create`, {
    headers: { Origin: BASE_URL },
    data: { bodyText: content, image: null },
  });
  expect(res.ok()).toBeTruthy();
  const data = (await res.json()) as { post: { id: string } };
  return data.post.id;
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    if (route.request().url().startsWith(BASE_URL)) return route.continue();
    return route.abort();
  });
});

test.afterAll(async () => {
  if (!process.env.POSTGRES_URL) return;
  const sql = postgres(process.env.POSTGRES_URL, { max: 1 });
  await sql`delete from nuvtra_user where username like ${"e2e_%"} or email like ${"e2e_%"} or email like ${"e2e_%@example.com"}`;
  await sql.end();
});

test("unauthenticated visitor is redirected from private route", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole("heading", { name: /Bine ai venit/ })).toBeVisible();
});

test("guest can browse the feed read-only", async ({ page }) => {
  await page.goto("/feed");
  await expect(page).toHaveURL(/\/feed/);
  await expect(page.getByText("Navighezi ca vizitator")).toBeVisible();
});

test("authenticated user can create and delete a post; other users cannot delete it", async ({
  browser,
}) => {
  const authorContext = await newContext(browser, );
  const otherContext = await newContext(browser, );
  const authorPage = await authorContext.newPage();
  const otherPage = await otherContext.newPage();

  await signUp(authorContext, "author");
  await signUp(otherContext, "other");

  const content = `E2E post ${Date.now()}`;
  await authorPage.goto("/feed");
  await authorPage.getByPlaceholder("La ce te gandesti?").fill(content);
  const [createResponse] = await Promise.all([
    authorPage.waitForResponse(
      (res) =>
        res.url().includes("/api/posts/create") &&
        res.request().method() === "POST",
    ),
    authorPage.getByRole("button", { name: "Posteaza" }).click(),
  ]);
  expect(createResponse.ok()).toBeTruthy();
  await expect(authorPage.getByText(content)).toBeVisible();

  await Promise.all([
    otherPage.waitForResponse(
      (res) =>
        res.url().includes("/api/posts/get") && res.request().method() === "GET",
    ),
    otherPage.goto("/feed"),
  ]);
  await expect(otherPage.getByText(content)).toBeVisible();

  const feedRes = await otherPage.request.get(
    `${BASE_URL}/api/posts/get?limit=20`,
  );
  const feed = (await feedRes.json()) as { posts: { id: string; content: string }[] };
  const post = feed.posts.find((item) => item.content === content);
  expect(post).toBeTruthy();
  if (!post) throw new Error("Post not found");

  const forbiddenDelete = await otherPage.request.post(
    `${BASE_URL}/api/posts/delete`,
    { headers: { Origin: BASE_URL }, data: { postId: post.id } },
  );
  expect(forbiddenDelete.status()).toBe(404);

  authorPage.on("dialog", (dialog) => void dialog.accept());
  const postCard = authorPage.locator("div.shadow-post", { hasText: content });
  await postCard.getByRole("button", { name: "Șterge" }).click();
  await expect(authorPage.getByText(content)).toHaveCount(0);

  await authorContext.close();
  await otherContext.close();
});

test("liking a post persists and duplicate likes are prevented", async ({
  browser,
}) => {
  const authorContext = await newContext(browser, );
  const likerContext = await newContext(browser, );
  const likerPage = await likerContext.newPage();

  await signUp(authorContext, "likeauthor");
  await signUp(likerContext, "liker");

  const authorPage = await authorContext.newPage();
  await authorPage.goto("/feed");
  const postId = await createPostViaApi(authorPage, `Like target ${Date.now()}`);

  await likerPage.goto(`/post/${postId}`);
  const likeButton = likerPage.locator("button[aria-pressed]").first();
  await expect(likeButton).toHaveAttribute("aria-pressed", "false");
  await Promise.all([
    likerPage.waitForResponse(
      (res) => res.url().includes("/api/like/create") && res.ok(),
    ),
    likeButton.click(),
  ]);
  await expect(likeButton).toHaveAttribute("aria-pressed", "true");
  await expect(likeButton).toContainText("1");

  await likerPage.reload();
  await expect(likerPage.locator("button[aria-pressed]").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const duplicate = await likerPage.request.post(`${BASE_URL}/api/like/create`, {
    headers: { Origin: BASE_URL },
    data: { postId },
  });
  expect(duplicate.ok()).toBeTruthy();
  const duplicateData = (await duplicate.json()) as { duplicate?: boolean };
  expect(duplicateData.duplicate).toBe(true);

  await authorContext.close();
  await likerContext.close();
});

test("follow user creates the relationship once", async ({ browser }) => {
  const targetContext = await newContext(browser, );
  const followerContext = await newContext(browser, );
  const followerPage = await followerContext.newPage();

  const target = await signUp(targetContext, "followtarget");
  await signUp(followerContext, "follower");

  await followerPage.goto(`/user/${target.id}`);
  await followerPage.getByRole("button", { name: "Urmărește" }).click();
  await expect(
    followerPage.getByRole("button", { name: "Nu urmari" }),
  ).toBeVisible();

  const check = await followerPage.request.get(
    `${BASE_URL}/api/follow/check?followingId=${target.id}`,
  );
  expect(await check.json()).toEqual({ isFollowing: true });

  const duplicate = await followerPage.request.post(
    `${BASE_URL}/api/follow/create`,
    { headers: { Origin: BASE_URL }, data: { followingId: target.id } },
  );
  expect(duplicate.ok()).toBeTruthy();
  expect(((await duplicate.json()) as { duplicate?: boolean }).duplicate).toBe(
    true,
  );

  await targetContext.close();
  await followerContext.close();
});

test("invalid comments are rejected and valid comments are saved", async ({
  browser,
}) => {
  const context = await newContext(browser, );
  const page = await context.newPage();
  await signUp(context, "commenter");
  await page.goto("/feed");
  const postId = await createPostViaApi(page, `Comment target ${Date.now()}`);

  await page.goto(`/post/${postId}`);
  await page.getByRole("button", { name: "Postează" }).click();
  await expect(page.getByText("Comentariul nu poate fi gol.")).toBeVisible();

  const whitespace = await page.request.post(`${BASE_URL}/api/comments/create`, {
    headers: { Origin: BASE_URL },
    data: { postId, content: "   " },
  });
  expect(whitespace.status()).toBe(400);

  const commentText = `E2E comment ${Date.now()}`;
  await page.getByPlaceholder("Adaugă un comentariu...").fill(commentText);
  await page.getByRole("button", { name: "Postează" }).click();
  await expect(page.getByText(commentText)).toBeVisible();

  await context.close();
});

test("invalid image uploads are rejected", async ({ browser }) => {
  const context = await newContext(browser, );
  const page = await context.newPage();
  await signUp(context, "uploader");
  await page.goto("/feed");

  const fileInput = page.locator('input[type="file"]').first();
  await fileInput.setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(
    page.getByText("Poți încărca doar imagini JPG, PNG, WebP sau GIF."),
  ).toBeVisible();

  const unauthContext = await newContext(browser, );
  const unauthRes = await unauthContext.request.post(`${BASE_URL}/api/upload`, {
    headers: { Origin: BASE_URL },
    data: {},
  });
  expect(unauthRes.status()).toBe(401);

  await unauthContext.close();
  await context.close();
});

test("notifications go to the correct recipient and can be marked read", async ({
  browser,
}) => {
  const authorContext = await newContext(browser, );
  const actorContext = await newContext(browser, );
  const authorPage = await authorContext.newPage();
  const actorPage = await actorContext.newPage();

  const author = await signUp(authorContext, "notifyauthor");
  await signUp(actorContext, "notifyactor");

  await authorPage.goto("/feed");
  const postId = await createPostViaApi(authorPage, `Notify target ${Date.now()}`);

  await actorContext.request.post(`${BASE_URL}/api/like/create`, {
    headers: { Origin: BASE_URL },
    data: { postId },
  });
  await actorContext.request.post(`${BASE_URL}/api/comments/create`, {
    headers: { Origin: BASE_URL },
    data: { postId, content: "notify comment" },
  });
  await actorContext.request.post(`${BASE_URL}/api/follow/create`, {
    headers: { Origin: BASE_URL },
    data: { followingId: author.id },
  });

  await authorPage.goto("/feed");
  await authorPage.reload();
  await authorPage.getByRole("button", { name: "Notificări" }).click();
  await expect(authorPage.getByText("a apreciat postarea ta")).toBeVisible();
  await expect(authorPage.getByText("a comentat la postarea ta")).toBeVisible();
  await expect(authorPage.getByText("a început să te urmărească")).toBeVisible();

  const actorNotes = await actorPage.request.post(
    `${BASE_URL}/api/notifications/get`,
    { headers: { Origin: BASE_URL }, data: {} },
  );
  expect(await actorNotes.json()).toEqual([]);

  await Promise.all([
    authorPage.waitForResponse(
      (res) =>
        res.url().includes("/api/notifications/mark-all-read") && res.ok(),
    ),
    authorPage.getByRole("button", { name: "Marchează toate citite" }).click(),
  ]);
  const unread = await authorPage.request.post(
    `${BASE_URL}/api/notifications/get`,
    { headers: { Origin: BASE_URL }, data: {} },
  );
  expect(await unread.json()).toEqual([]);

  await authorContext.close();
  await actorContext.close();
});

test("feed tabs, saved posts, trending topics and share actions work", async ({
  browser,
}) => {
  const viewerContext = await newContext(browser, {
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const authorContext = await newContext(browser, );
  const viewerPage = await viewerContext.newPage();
  const authorContextPage = await authorContext.newPage();

  const author = await signUp(authorContext, "feedauthor");
  await signUp(viewerContext, "feedviewer");
  await authorContextPage.goto("/feed");

  const topic = `e2etrend${Date.now()}`;
  const content = `Feed feature post #${topic}`;
  await createPostViaApi(authorContextPage, content);

  const follow = await viewerPage.request.post(`${BASE_URL}/api/follow/create`, {
    headers: { Origin: BASE_URL },
    data: { followingId: author.id },
  });
  expect(follow.ok()).toBeTruthy();

  await viewerPage.goto("/feed");
  await expect(viewerPage.getByRole("button", { name: "Pentru tine" })).toBeVisible();
  await expect(viewerPage.getByRole("button", { name: "Urmărești" })).toBeVisible();
  await expect(
    viewerPage.getByRole("link", { name: `#${topic}`, exact: true }).first(),
  ).toBeVisible();

  await viewerPage.getByRole("button", { name: "Urmărești" }).click();
  await expect(viewerPage.getByText(content)).toBeVisible();

  await viewerPage.getByRole("button", { name: "Pentru tine" }).click();
  const postCard = viewerPage.locator("div.shadow-post", { hasText: content });
  await expect(postCard.getByText("Sugerat pentru tine")).toBeVisible();
  await Promise.all([
    viewerPage.waitForResponse(
      (res) => res.url().includes("/api/posts/save") && res.ok(),
    ),
    postCard.getByRole("button", { name: "Salvează" }).click(),
  ]);
  await expect(postCard.getByRole("button", { name: "Salvat" })).toBeVisible();
  await postCard.getByRole("button", { name: "Distribuie" }).click();
  await expect(postCard.getByRole("button", { name: "Copiat!" })).toBeVisible();

  await viewerPage.goto("/saved");
  await expect(viewerPage.getByText(content)).toBeVisible();

  await viewerContext.close();
  await authorContext.close();
});

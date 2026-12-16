import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTableCreator,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// Create a custom pgTable function with the prefix
const pgTable = pgTableCreator((name) => `nuvtra_${name}`);

export const users = pgTable("user", {
  id: varchar("id", { length: 256 }).primaryKey().notNull().unique(),
  name: varchar("name", { length: 256 }).notNull().default(""),
  username: varchar("username", { length: 256 }).notNull().unique(),
  email: varchar("email", { length: 256 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: varchar("image", { length: 512 }),
  bio: text("bio"),
  avatar: varchar("avatar", { length: 512 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  location: varchar("location", { length: 256 }),
});

export const sessions = pgTable("session", {
  id: varchar("id", { length: 256 }).primaryKey().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: varchar("token", { length: 512 }).notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
}, (table) => ({
  userIdIdx: index("nuvtra_session_user_id_idx").on(table.userId),
}));

export const accounts = pgTable("account", {
  id: varchar("id", { length: 256 }).primaryKey().notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
});

export const verifications = pgTable("verification", {
  id: varchar("id", { length: 256 }).primaryKey().notNull(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
});

export const posts = pgTable("post", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  content: text("content").notNull(),
  imageUrl: varchar("image_url", { length: 512 }),
  hashtags: text("hashtags")
    .array()
    .default(sql`ARRAY[]::text[]`)
    .notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  authorId: varchar("author_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
}, (table) => ({
  authorIdIdx: index("nuvtra_post_author_id_idx").on(table.authorId),
  timestampIdx: index("nuvtra_post_timestamp_idx").on(table.timestamp),
  cursorIdx: index("nuvtra_post_timestamp_id_idx").on(
    table.timestamp,
    table.id,
  ),
}));

export const comments = pgTable("comment", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  content: text("content").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  authorId: varchar("author_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
}, (table) => ({
  postIdIdx: index("nuvtra_comment_post_id_idx").on(table.postId),
  timestampIdx: index("nuvtra_comment_timestamp_idx").on(table.timestamp),
  postCursorIdx: index("nuvtra_comment_post_timestamp_id_idx").on(
    table.postId,
    table.timestamp,
    table.id,
  ),
  authorIdIdx: index("nuvtra_comment_author_id_idx").on(table.authorId),
}));

export const likes = pgTable("like", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
}, (table) => ({
  userPostUnique: uniqueIndex("nuvtra_like_user_post_unique").on(
    table.userId,
    table.postId,
  ),
  postIdIdx: index("nuvtra_like_post_id_idx").on(table.postId),
  userIdIdx: index("nuvtra_like_user_id_idx").on(table.userId),
}));

export const savedPosts = pgTable("saved_post", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  userPostUnique: uniqueIndex("nuvtra_saved_post_user_post_unique").on(
    table.userId,
    table.postId,
  ),
  userIdIdx: index("nuvtra_saved_post_user_id_idx").on(table.userId),
  postIdIdx: index("nuvtra_saved_post_post_id_idx").on(table.postId),
}));

export const notificationTypeEnum = pgEnum("notification_type", [
  "LIKE",
  "COMMENT",
  "FOLLOW",
]);

export const notifications = pgTable("notification", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  type: notificationTypeEnum("type").notNull(),
  message: text("message").notNull(),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdById: varchar("created_by_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
  isRead: boolean("is_read").default(false).notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  userIdIdx: index("nuvtra_notification_user_id_idx").on(table.userId),
  unreadIdx: index("nuvtra_notification_user_unread_idx").on(
    table.userId,
    table.isRead,
    table.timestamp,
  ),
  followUnique: uniqueIndex("nuvtra_notification_follow_unique")
    .on(table.userId, table.createdById)
    .where(sql`${table.type} = 'FOLLOW'`),
  likeUnique: uniqueIndex("nuvtra_notification_like_unique")
    .on(table.userId, table.createdById, table.postId)
    .where(sql`${table.type} = 'LIKE'`),
}));

export const follows = pgTable("follow", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  followerId: varchar("follower_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  followingId: varchar("following_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  timestamp: timestamp("timestamp", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  followerFollowingUnique: uniqueIndex(
    "nuvtra_follow_follower_following_unique",
  ).on(table.followerId, table.followingId),
  followerIdIdx: index("nuvtra_follow_follower_id_idx").on(table.followerId),
  followingIdIdx: index("nuvtra_follow_following_id_idx").on(
    table.followingId,
  ),
  noSelfFollow: check(
    "nuvtra_follow_no_self_check",
    sql`${table.followerId} <> ${table.followingId}`,
  ),
}));

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  posts: many(posts),
  comments: many(comments),
  likes: many(likes),
  savedPosts: many(savedPosts),
  receivedNotifications: many(notifications, {
    relationName: "userNotifications",
  }),
  createdNotifications: many(notifications, {
    relationName: "createdNotifications",
  }),
  followedBy: many(follows, {
    relationName: "following",
  }),
  following: many(follows, {
    relationName: "follower",
  }),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, {
    fields: [posts.authorId],
    references: [users.id],
  }),
  comments: many(comments),
  likes: many(likes),
  savedBy: many(savedPosts),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  post: one(posts, {
    fields: [comments.postId],
    references: [posts.id],
  }),
  author: one(users, {
    fields: [comments.authorId],
    references: [users.id],
  }),
}));

export const likesRelations = relations(likes, ({ one }) => ({
  user: one(users, {
    fields: [likes.userId],
    references: [users.id],
  }),
  post: one(posts, {
    fields: [likes.postId],
    references: [posts.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  recipient: one(users, {
    fields: [notifications.userId],
    references: [users.id],
    relationName: "userNotifications",
  }),
  creator: one(users, {
    fields: [notifications.createdById],
    references: [users.id],
    relationName: "createdNotifications",
  }),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(users, {
    fields: [follows.followerId],
    references: [users.id],
    relationName: "follower",
  }),
  following: one(users, {
    fields: [follows.followingId],
    references: [users.id],
    relationName: "following",
  }),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const savedPostsRelations = relations(savedPosts, ({ one }) => ({
  user: one(users, {
    fields: [savedPosts.userId],
    references: [users.id],
  }),
  post: one(posts, {
    fields: [savedPosts.postId],
    references: [posts.id],
  }),
}));

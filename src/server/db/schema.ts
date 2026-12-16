import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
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
  nameChangedAt: timestamp("name_changed_at", { withTimezone: true }),
  username: varchar("username", { length: 256 }).notNull().unique(),
  email: varchar("email", { length: 256 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  verified: boolean("verified").default(false).notNull(),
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
  isPrivate: boolean("is_private").default(false).notNull(),
  role: varchar("role", { length: 32 }).default("user").notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => ({
  usernameLengthCheck: check(
    "nuvtra_user_username_length_check",
    sql`char_length(${table.username}) BETWEEN 1 AND 256`,
  ),
  emailLengthCheck: check(
    "nuvtra_user_email_length_check",
    sql`char_length(${table.email}) BETWEEN 3 AND 256`,
  ),
  bioLengthCheck: check(
    "nuvtra_user_bio_length_check",
    sql`${table.bio} IS NULL OR char_length(${table.bio}) <= 500`,
  ),
  locationLengthCheck: check(
    "nuvtra_user_location_length_check",
    sql`${table.location} IS NULL OR char_length(${table.location}) <= 256`,
  ),
  roleCheck: check(
    "nuvtra_user_role_check",
    sql`${table.role} IN ('user', 'admin')`,
  ),
}));

export const rateLimits = pgTable("rate_limit", {
  key: varchar("key", { length: 512 }).primaryKey().notNull(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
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

export const moderationStatusEnum = pgEnum("moderation_status", [
  "visible",
  "pending",
  "hidden",
  "removed",
]);

export const reportStatusEnum = pgEnum("report_status", [
  "open",
  "reviewed",
  "dismissed",
]);

export const reportTargetTypeEnum = pgEnum("report_target_type", [
  "POST",
  "COMMENT",
  "USER",
]);

export const postStatusEnum = pgEnum("post_status", [
  "published",
  "draft",
  "scheduled",
]);

export const posts = pgTable("post", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  content: text("content").notNull(),
  imageUrl: varchar("image_url", { length: 512 }),
  mediaUrls: text("media_urls")
    .array()
    .default(sql`ARRAY[]::text[]`)
    .notNull(),
  pinned: boolean("pinned").default(false).notNull(),
  status: postStatusEnum("status").default("published").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  moderationStatus: moderationStatusEnum("moderation_status")
    .default("visible")
    .notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  hashtags: text("hashtags")
    .array()
    .default(sql`ARRAY[]::text[]`)
    .notNull(),
  mentions: text("mentions")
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
  contentLengthCheck: check(
    "nuvtra_post_content_length_check",
    sql`char_length(${table.content}) BETWEEN 1 AND 5000`,
  ),
  mediaLimitCheck: check(
    "nuvtra_post_media_limit_check",
    sql`cardinality(${table.mediaUrls}) <= 4`,
  ),
  moderationIdx: index("nuvtra_post_moderation_idx").on(
    table.moderationStatus,
    table.deletedAt,
  ),
  scheduledIdx: index("nuvtra_post_scheduled_idx")
    .on(table.status, table.scheduledAt)
    .where(sql`${table.status} = 'scheduled'`),
  hashtagsIdx: index("nuvtra_post_hashtags_gin_idx").using(
    "gin",
    table.hashtags,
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
  mentions: text("mentions")
    .array()
    .default(sql`ARRAY[]::text[]`)
    .notNull(),
  moderationStatus: moderationStatusEnum("moderation_status")
    .default("visible")
    .notNull(),
}, (table) => ({
  postIdIdx: index("nuvtra_comment_post_id_idx").on(table.postId),
  contentLengthCheck: check(
    "nuvtra_comment_content_length_check",
    sql`char_length(${table.content}) BETWEEN 1 AND 1000`,
  ),
  moderationIdx: index("nuvtra_comment_moderation_idx").on(
    table.moderationStatus,
    table.postId,
  ),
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
  "MENTION",
  "MESSAGE",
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

export const postViews = pgTable("post_view", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  viewerId: varchar("viewer_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  postViewerUnique: uniqueIndex("nuvtra_post_view_post_viewer_unique").on(
    table.postId,
    table.viewerId,
  ),
  postIdIdx: index("nuvtra_post_view_post_id_idx").on(table.postId),
  viewerIdIdx: index("nuvtra_post_view_viewer_id_idx").on(table.viewerId),
}));

export const profileViews = pgTable("profile_view", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  profileUserId: varchar("profile_user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  viewerId: varchar("viewer_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  profileViewerUnique: uniqueIndex(
    "nuvtra_profile_view_profile_viewer_unique",
  ).on(table.profileUserId, table.viewerId),
  profileUserIdIdx: index("nuvtra_profile_view_profile_user_id_idx").on(
    table.profileUserId,
    table.createdAt,
  ),
}));

export const reports = pgTable("report", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  reporterId: varchar("reporter_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  targetType: reportTargetTypeEnum("target_type").notNull(),
  targetId: varchar("target_id", { length: 256 }).notNull(),
  reason: varchar("reason", { length: 100 }).notNull(),
  details: text("details"),
  status: reportStatusEnum("status").default("open").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  reporterTargetUnique: uniqueIndex("nuvtra_report_reporter_target_unique").on(
    table.reporterId,
    table.targetType,
    table.targetId,
  ),
  targetIdx: index("nuvtra_report_target_idx").on(
    table.targetType,
    table.targetId,
  ),
  statusIdx: index("nuvtra_report_status_idx").on(
    table.status,
    table.createdAt,
  ),
  reasonLengthCheck: check(
    "nuvtra_report_reason_length_check",
    sql`char_length(${table.reason}) BETWEEN 1 AND 100`,
  ),
  detailsLengthCheck: check(
    "nuvtra_report_details_length_check",
    sql`${table.details} IS NULL OR char_length(${table.details}) <= 1000`,
  ),
}));

export const blocks = pgTable("block", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  blockerId: varchar("blocker_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  blockedId: varchar("blocked_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  blockerBlockedUnique: uniqueIndex(
    "nuvtra_block_blocker_blocked_unique",
  ).on(table.blockerId, table.blockedId),
  blockerIdIdx: index("nuvtra_block_blocker_id_idx").on(table.blockerId),
  blockedIdIdx: index("nuvtra_block_blocked_id_idx").on(table.blockedId),
  noSelfBlock: check(
    "nuvtra_block_no_self_check",
    sql`${table.blockerId} <> ${table.blockedId}`,
  ),
}));

export const messages = pgTable("message", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  senderId: varchar("sender_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  recipientId: varchar("recipient_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  senderRecipientIdx: index("nuvtra_message_sender_recipient_idx").on(
    table.senderId,
    table.recipientId,
    table.createdAt,
  ),
  recipientUnreadIdx: index("nuvtra_message_recipient_unread_idx").on(
    table.recipientId,
    table.readAt,
  ),
  recipientSenderCreatedIdx: index(
    "nuvtra_message_recipient_sender_created_idx",
  ).on(table.recipientId, table.senderId, table.createdAt),
  contentLengthCheck: check(
    "nuvtra_message_content_length_check",
    sql`char_length(${table.content}) BETWEEN 1 AND 2000`,
  ),
}));

export const stories = pgTable("story", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  authorId: varchar("author_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  imageUrl: varchar("image_url", { length: 512 }).notNull(),
  caption: text("caption"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  authorIdIdx: index("nuvtra_story_author_id_idx").on(table.authorId),
  expiresAtIdx: index("nuvtra_story_expires_at_idx").on(table.expiresAt),
  captionLengthCheck: check(
    "nuvtra_story_caption_length_check",
    sql`${table.caption} IS NULL OR char_length(${table.caption}) <= 300`,
  ),
}));

export const collections = pgTable("collection", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  userId: varchar("user_id", { length: 256 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  userCollectionUnique: uniqueIndex("nuvtra_collection_user_name_unique").on(
    table.userId,
    table.name,
  ),
  userIdIdx: index("nuvtra_collection_user_id_idx").on(table.userId),
  nameLengthCheck: check(
    "nuvtra_collection_name_length_check",
    sql`char_length(${table.name}) BETWEEN 1 AND 100`,
  ),
}));

export const collectionPosts = pgTable("collection_post", {
  id: uuid("id")
    .primaryKey()
    .unique()
    .default(sql`gen_random_uuid()`),
  collectionId: uuid("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`CURRENT_TIMESTAMP`)
    .notNull(),
}, (table) => ({
  collectionPostUnique: uniqueIndex(
    "nuvtra_collection_post_collection_post_unique",
  ).on(table.collectionId, table.postId),
  collectionIdIdx: index("nuvtra_collection_post_collection_id_idx").on(
    table.collectionId,
    table.createdAt,
  ),
  postIdIdx: index("nuvtra_collection_post_post_id_idx").on(table.postId),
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

export const messagesRelations = relations(messages, ({ one }) => ({
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
    relationName: "sentMessages",
  }),
  recipient: one(users, {
    fields: [messages.recipientId],
    references: [users.id],
    relationName: "receivedMessages",
  }),
}));

export const storiesRelations = relations(stories, ({ one }) => ({
  author: one(users, {
    fields: [stories.authorId],
    references: [users.id],
  }),
}));

export const collectionsRelations = relations(collections, ({ one, many }) => ({
  user: one(users, {
    fields: [collections.userId],
    references: [users.id],
  }),
  items: many(collectionPosts),
}));

export const collectionPostsRelations = relations(collectionPosts, ({ one }) => ({
  collection: one(collections, {
    fields: [collectionPosts.collectionId],
    references: [collections.id],
  }),
  post: one(posts, {
    fields: [collectionPosts.postId],
    references: [posts.id],
  }),
}));

export const blocksRelations = relations(blocks, ({ one }) => ({
  blocker: one(users, {
    fields: [blocks.blockerId],
    references: [users.id],
    relationName: "blocker",
  }),
  blocked: one(users, {
    fields: [blocks.blockedId],
    references: [users.id],
    relationName: "blocked",
  }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  reporter: one(users, {
    fields: [reports.reporterId],
    references: [users.id],
  }),
}));

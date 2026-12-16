import { z } from "zod";

const DEFAULT_ALLOWED_MEDIA_HOSTS = [
  "github.com",
  "raw.githubusercontent.com",
  "public.blob.vercel-storage.com",
];

export function isAllowedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    const extraHosts = (process.env.ALLOWED_MEDIA_HOSTS ?? "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);
    const hostname = url.hostname.toLowerCase();
    return [...DEFAULT_ALLOWED_MEDIA_HOSTS, ...extraHosts].some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}

export const mediaUrlSchema = z
  .string()
  .trim()
  .max(512)
  .refine(isAllowedMediaUrl, { message: "Invalid media URL" });

export const userUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "Numele afișat nu poate fi gol." })
    .max(80, {
      message: "Numele afișat poate avea maximum 80 de caractere.",
    })
    .optional(),
  username: z.string().optional(),
  email: z.string().optional(),
  bio: z.string().max(500, { message: "Bio poate avea maximum 500 de caractere." }).nullable().optional(),
  avatar: mediaUrlSchema.nullable().or(z.literal("")).optional(),
  location: z.string().max(256).nullable().optional(),
  isPrivate: z.boolean().optional(),
});

export const postCreateSchema = z
  .object({
    bodyText: z
      .string()
      .trim()
      .min(1, { message: "Scrie ceva înainte de a posta." })
      .max(5000, {
        message: "Postarea poate avea maximum 5000 de caractere.",
      }),
    image: mediaUrlSchema.nullable().optional(),
    mediaUrls: z.array(mediaUrlSchema).max(4, {
      message: "O postare poate include maximum 4 imagini.",
    }).nullable().optional(),
    status: z.enum(["published", "draft", "scheduled"]).optional(),
    scheduledAt: z.string().nullable().optional(),
  })
  .refine(
    (data) => {
      const status = data.status ?? "published";
      if (status !== "scheduled") return true;
      if (!data.scheduledAt) return false;
      const date = new Date(data.scheduledAt);
      return !Number.isNaN(date.getTime()) && date.getTime() > Date.now();
    },
    { message: "scheduledAt must be in the future" },
  );

export const postUpdateSchema = z.object({
  postId: z.string().min(1, { message: "Post ID is required" }),
  content: z
    .string()
    .trim()
    .min(1, { message: "Post content is required" })
    .max(5000, {
      message: "Post content must be 5000 characters or less",
    }),
  image: mediaUrlSchema.nullable().optional(),
  mediaUrls: z
    .array(mediaUrlSchema)
    .max(4, { message: "A post can include up to 4 media items" })
    .nullable()
    .optional(),
});

export const commentCreateSchema = z.object({
  postId: z.string().min(1),
  content: z
    .string()
    .trim()
    .min(1, { message: "Comment content is required" })
    .max(1000, { message: "Comment must be 1000 characters or less" }),
});

export const messageSendSchema = z.object({
  recipientId: z.string().min(1),
  content: z
    .string()
    .trim()
    .min(1, { message: "Message content is required" })
    .max(2000, { message: "Message must be 2000 characters or less" }),
});

export const reportSchema = z.object({
  targetType: z.enum(["POST", "COMMENT", "USER"]),
  targetId: z.string().trim().min(1),
  reason: z
    .string()
    .trim()
    .min(1, { message: "Reason is required" })
    .max(100, { message: "Reason must be 100 characters or less" }),
  details: z
    .string()
    .trim()
    .max(1000, { message: "Details must be 1000 characters or less" })
    .optional(),
});

export function firstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request";
}

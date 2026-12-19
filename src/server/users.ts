import { users } from "~/server/db/schema";

/**
 * Columns that are safe to expose to other authenticated users.
 * Never include email, role, deletion state, or internal timestamps here.
 */
export const publicUserColumns = {
  id: true,
  name: true,
  username: true,
  avatar: true,
  image: true,
  bio: true,
  location: true,
  verified: true,
  isPrivate: true,
  createdAt: true,
} as const;

export type PublicUser = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  image: string | null;
  bio: string | null;
  location: string | null;
  verified: boolean;
  isPrivate: boolean;
  createdAt: Date;
};

export function toPublicUser(user: {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  image: string | null;
  bio: string | null;
  location: string | null;
  verified: boolean;
  isPrivate: boolean;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    image: user.image,
    bio: user.bio,
    location: user.location,
    verified: user.verified,
    isPrivate: user.isPrivate,
    createdAt: user.createdAt,
  };
}

export const publicUserSelect = {
  id: users.id,
  name: users.name,
  username: users.username,
  avatar: users.avatar,
  image: users.image,
  bio: users.bio,
  location: users.location,
  verified: users.verified,
  isPrivate: users.isPrivate,
  createdAt: users.createdAt,
} as const;

export type SelfUser = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  isPrivate: boolean;
  verified: boolean;
  nameChangedAt: Date | null;
};

/** Safe DTO for the authenticated user's own profile endpoints. */
export function toSelfUser(user: {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  isPrivate: boolean;
  verified: boolean;
  nameChangedAt: Date | null;
}): SelfUser {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    avatar: user.avatar,
    bio: user.bio,
    location: user.location,
    isPrivate: user.isPrivate,
    verified: user.verified,
    nameChangedAt: user.nameChangedAt,
  };
}

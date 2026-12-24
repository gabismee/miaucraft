export type Role = "admin" | "moderator" | "user";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "ADM",
  moderator: "Moderador",
  user: "Membro",
};

/** Highest role a person holds; no role row means a normal member. */
export function topRole(roles: readonly string[]): Role {
  if (roles.includes("admin")) return "admin";
  if (roles.includes("moderator")) return "moderator";
  return "user";
}

/** Only ADMs approve/refuse, ban, remove members, create invites and change roles. */
export const canManageMembers = (role: Role) => role === "admin";

/** Only ADMs publish, edit and delete server events and announcements; members read, like and say they are going. */
export const canPostEvents = (role: Role) => role === "admin";
export const canPostAnnouncements = (role: Role) => role === "admin";

/** Only ADMs hand a profile medal over or take it back, after checking the photo. */
export const canAwardMedals = (role: Role) => role === "admin";

/** ADMs and moderators moderate chats, posts, reports and support requests. */
export const canModerate = (role: Role) => role === "admin" || role === "moderator";

export type WallPermission = "public" | "followers" | "private";

/** Who may write on a profile wall: the owner always; others as the owner chose (the database enforces it). */
export function canWriteOnWall(permission: string, who: { isOwner: boolean; follows: boolean }): boolean {
  if (who.isOwner) return true;
  if (permission === "public") return true;
  return permission === "followers" && who.follows;
}

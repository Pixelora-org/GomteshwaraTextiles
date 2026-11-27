/** Display name for a new profile. Clerk fields only; falls back to a placeholder. */
export function displayNameFromClerk(user: {
  firstName: string | null;
  lastName: string | null;
  username: string | null;
} | null): string {
  const combined = [user?.firstName, user?.lastName]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .trim();

  if (combined) {
    return combined.slice(0, 80);
  }

  if (user?.username?.trim()) {
    return user.username.trim().slice(0, 80);
  }

  return "New member";
}

export function initialsFromName(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return letters || "?";
}

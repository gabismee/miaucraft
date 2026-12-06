/** Login names are lowercase, without accents, 3–24 chars of letters, digits, "_" or ".". */
export function normalizeUsername(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, "");
}

export const isValidUsername = (u: string) => /^[a-z0-9_.]{3,24}$/.test(u);

/** Accounts have no real e-mail: the login name is mapped to an internal address. */
export const loginAddress = (username: string) => `${username}@smiaup.local`;

export const usernameFromAddress = (address: string) => address.split("@")[0] ?? "";

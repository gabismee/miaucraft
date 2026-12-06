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

export const PASSWORD_MIN = 8;

/** What is wrong with a password change, in words the member can read; null when it may go ahead. */
export function passwordProblem(v: { current: string; next: string; confirm: string }): string | null {
  if (!v.current) return "Digite a sua senha atual.";
  if (v.next.length < PASSWORD_MIN) return `A nova senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
  if (v.next !== v.confirm) return "As duas senhas novas não são iguais.";
  if (v.next === v.current) return "A nova senha precisa ser diferente da atual.";
  return null;
}

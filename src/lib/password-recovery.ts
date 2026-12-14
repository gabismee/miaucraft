import { isValidUsername, normalizeUsername, PASSWORD_MIN } from "@/lib/username";

export function recoveryRequest(input: { nick: string; details: string }) {
  if (typeof input?.nick !== "string" || typeof input.details !== "string" || input.nick.length > 24) throw new Error("Confira o nick e a descrição.");
  const nick = normalizeUsername(input.nick);
  const details = input.details.trim();
  if (!isValidUsername(nick)) throw new Error("Informe seu nick de entrada (3 a 24 caracteres).");
  if (details.length < 10 || details.length > 500) throw new Error("Conte como um ADM pode confirmar sua identidade, em 10 a 500 caracteres.");
  return { nick, details };
}

export function recoveryPassword(input: { nick: string; code: string; password: string }) {
  if (typeof input?.nick !== "string" || typeof input.code !== "string" || typeof input.password !== "string" || input.nick.length > 24) throw new Error("Confira o nick, o código e a nova senha.");
  const nick = normalizeUsername(input.nick);
  const code = input.code.trim().toLowerCase();
  if (!isValidUsername(nick) || !/^[a-f0-9]{32}$/.test(code)) throw new Error("Confira o nick e o código recebido do ADM.");
  if (input.password.length < PASSWORD_MIN || input.password.length > 128) throw new Error("A nova senha precisa ter de 8 a 128 caracteres.");
  return { nick, code, password: input.password };
}

export async function recoveryHash(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function newRecoveryCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
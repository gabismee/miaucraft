const KNOWN: [RegExp, string][] = [
  [/failed to fetch|networkerror|load failed|network request failed/i, "Sem conexão. Confira a internet e tente de novo."],
  [/row-level security|permission denied|not authorized|insufficient privilege/i, "Você não tem permissão para fazer isso."],
  [/duplicate key|already exists/i, "Isso já existe."],
  [/jwt|session.*(expired|missing)|not authenticated/i, "Sua sessão expirou. Entre de novo."],
  [/payload too large|exceeded the maximum allowed size/i, "O arquivo é grande demais."],
  [/violates (check|not-null|foreign key) constraint|invalid input/i, "Não foi possível salvar. Confira o que foi preenchido."],
  [/timeout|timed out/i, "Demorou demais. Tente de novo."],
];

/** Turns a technical error into a sentence a member understands; our own Portuguese messages pass through. */
export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  for (const [pattern, text] of KNOWN) if (pattern.test(message)) return text;
  return message || "Algo deu errado. Tente de novo.";
}

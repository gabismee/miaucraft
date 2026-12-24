import { plainText } from "@/lib/rich-text";

const STATUS: Record<string, string> = { aberto: "aberto", em_andamento: "em andamento", resolvido: "resolvido" };

const DELETED: Record<string, string> = {
  post: "um post de",
  comment: "um comentário de",
  wall: "um recado de",
  topic: "um tópico do fórum de",
  reply: "uma resposta do fórum de",
  listing: "um anúncio do Mural de",
  quiz: "um quiz de",
  wiki: "uma wiki de",
  community: "a comunidade criada por",
  gallery: "uma imagem da galeria de",
  message: "uma mensagem do chat de",
  sticker: "um sticker de",
};

const STAFF_ROW: Record<string, string> = {
  report_updated: "tratou uma denúncia",
  report_deleted: "apagou uma denúncia",
  ticket_updated: "atualizou um pedido de suporte",
  ticket_deleted: "apagou um pedido de suporte",
  announcement_created: "publicou um aviso",
  announcement_deleted: "apagou um aviso",
  event_created: "criou um evento",
  event_updated: "editou um evento",
  event_deleted: "apagou um evento",
};

export type LogEntry = { action: string; target: string; detail: string };

/** What an entry of the administration log says, after the name of who did it. */
export function logText({ action, target, detail }: LogEntry): { text: string; quote: string } {
  const who = target || "alguém";
  if (action === "member_approved") return { text: detail === "banned" ? `desbaniu ${who}` : `aceitou ${who} no site`, quote: "" };
  if (action === "member_rejected") return { text: `recusou o pedido de entrada de ${who}`, quote: "" };
  if (action === "member_banned") return { text: `baniu ${who}`, quote: "" };
  if (action === "member_pending") return { text: `voltou ${who} para a fila de espera`, quote: "" };
  if (action === "member_removed") return { text: `removeu a conta de ${who}`, quote: "" };
  if (action === "recovery_approved") return { text: `liberou a recuperação de senha de ${who}`, quote: "" };
  if (action === "recovery_rejected") return { text: `recusou a recuperação de senha de ${who}`, quote: "" };
  if (action === "recovery_completed") return { text: `confirmou a recuperação de senha de ${who}`, quote: "" };
  if (action === "medal_awarded") return { text: `entregou a medalha a ${who}`, quote: "" };
  if (action === "medal_removed") return { text: `tirou a medalha de ${who}`, quote: "" };
  if (action === "role_admin") return { text: `colocou ${who} como ADM`, quote: "" };
  if (action === "role_moderator") return { text: `colocou ${who} como moderador`, quote: "" };
  if (action === "role_user") return { text: `tirou o cargo de ${who}`, quote: "" };
  if (action.startsWith("delete_")) {
    const what = DELETED[action.slice(7)];
    if (what) return { text: `apagou ${what} ${who}`, quote: plainText(detail) };
  }
  const row = STAFF_ROW[action];
  if (row) {
    const status = STATUS[detail];
    return { text: status ? `${row} (${status})` : row, quote: plainText(target) };
  }
  return { text: action, quote: "" };
}

/** The groups the log can be filtered by; each one covers the actions whose code starts with a prefix. */
export const LOG_GROUPS = [
  { id: "recuperacao", label: "Recuperação de senha", prefixes: ["recovery_"] },
  { id: "membros", label: "Entrada, banimento e remoção", prefixes: ["member_"] },
  { id: "cargos", label: "Cargos", prefixes: ["role_"] },
  { id: "medalhas", label: "Medalhas", prefixes: ["medal_"] },
  { id: "apagados", label: "Conteúdo apagado", prefixes: ["delete_"] },
  { id: "denuncias", label: "Denúncias", prefixes: ["report_"] },
  { id: "suporte", label: "Suporte", prefixes: ["ticket_"] },
  { id: "avisos", label: "Avisos e eventos", prefixes: ["announcement_", "event_"] },
] as const;

export function logGroupOf(action: string): string | null {
  return LOG_GROUPS.find((g) => g.prefixes.some((p) => action.startsWith(p)))?.id ?? null;
}

/** A day picked in the filter ("2026-12-06"), as the instant it starts in the reader's own timezone. */
export function dayStart(day: string, addDays = 0): string | null {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d + addDays).toISOString();
}

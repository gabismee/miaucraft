/** What a member can send to the team through Suporte. */
export const TICKET_KINDS = {
  erro: { label: "Erro", button: "Reportar erro", placeholder: "O que aconteceu? Como repetir o erro?" },
  suporte: { label: "Suporte", button: "Pedir suporte", placeholder: "Com o que você precisa de ajuda?" },
  denuncia: {
    label: "Denúncia",
    button: "Fazer denúncia",
    placeholder: "Quem você está denunciando? O que aconteceu e onde? Anexe uma imagem ou vídeo se tiver.",
  },
  sugestao: { label: "Sugestão", button: "Dar sugestão", placeholder: "Qual é a sua ideia para o site ou para o servidor?" },
} as const;

export type TicketKind = keyof typeof TICKET_KINDS;

export const ticketLabel = (kind: string) =>
  kind in TICKET_KINDS ? TICKET_KINDS[kind as TicketKind].label : "Suporte";

/** Mirrors the database's allowed conversation states. */
export function canReplyToTicket(status: string): boolean {
  return status === "aberto" || status === "em_andamento";
}

/** Names are supplied by protected database functions, never public profile lookups. */
export function supportSenderLabel(role: string, name: string | null, staff = false, isOwn = false): string {
  const label = role === "admin" && name ? name : staff ? "Equipe" : "Solicitante";
  return `${label}${isOwn ? " (você)" : ""}`;
}

export type SupportView = "abertos" | "historico" | "todos";

/** Search only identity already returned by the protected support functions. */
export function matchesSupportTicket(ticket: { status: string; title: string; description: string; author_name: string | null }, view: SupportView, search: string): boolean {
  if (view === "abertos" && ticket.status === "resolvido") return false;
  if (view === "historico" && ticket.status !== "resolvido") return false;
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  const wanted = normalize(search.trim());
  return !wanted || [ticket.title, ticket.description, ticket.author_name ?? ""].some((text) => normalize(text).includes(wanted));
}

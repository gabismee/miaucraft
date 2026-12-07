/** Kinds of notification a member can turn off in Configurações (the database skips the muted ones). */
export const NOTIFICATION_KINDS = [
  { id: "like", label: "Curtidas", hint: "Quando alguém curte seu post" },
  { id: "comment", label: "Comentários", hint: "Quando comentam no seu post" },
  { id: "repost", label: "Republicações", hint: "Quando republicam algo seu" },
  { id: "follow", label: "Novos seguidores", hint: "Quando alguém começa a seguir você" },
  { id: "mention", label: "Marcações com @", hint: "Quando marcam você em um chat" },
  { id: "invite", label: "Convites para comunidades", hint: "Quando convidam você para uma comunidade" },
  { id: "wall", label: "Recados no perfil", hint: "Quando deixam um recado no seu perfil" },
  { id: "announcement", label: "Avisos da administração", hint: "Quando sai um aviso ou atualização" },
  { id: "chat", label: "Mensagens novas nos chats", hint: "O aviso que aparece na tela quando chega mensagem" },
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]["id"];

/** The muted list after switching one kind on or off. */
export function toggleMuted(muted: readonly string[], kind: NotificationKind, receive: boolean): string[] {
  const rest = muted.filter((k) => k !== kind);
  return receive ? rest : [...rest, kind];
}

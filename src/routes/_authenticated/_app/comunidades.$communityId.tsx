import { MemberName } from "@/components/member-name";
import { confirmAction } from "@/components/confirm";
import { Loading } from "@/components/loading";
import { friendlyError } from "@/lib/errors";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ban,
  Bell,
  BellOff,
  BarChart3,
  CornerUpLeft,
  Flag,
  ImagePlus,
  LogIn,
  LogOut,
  Mic,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Plus,
  ScrollText,
  Users,
  Search,
  Send,
  SmilePlus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CommunityImage } from "@/components/community-image";
import { CommunityInfo } from "@/components/community-info";
import { CommunityMembers } from "@/components/community-members";
import { CommunityVoice } from "@/components/community-voice";
import { PollBars } from "@/components/poll-bars";
import { AudioMessage, VoiceRecorder } from "@/components/voice-message";
import { StickerDialog, StickerImage, StickerPicker } from "@/components/stickers";
import { AdminCrown } from "@/components/role-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { type Author, StoredImage, timeAgo, UserAvatar } from "@/components/user-avatar";
import { supabase } from "@/integrations/supabase/client";
import {
  activeMention,
  DELETED_VISIBLE_MS,
  isShownInChat,
  mentionedIds,
  REACTIONS,
  splitMentions,
  typingText,
} from "@/lib/chat";
import {
  canManageCommunity,
  canPinMessages,
  membersLabel,
  useCommunityMembers,
  useDeclineInvite,
  useMembership,
  useMyInvites,
  useMuteCommunity,
  useMutedCommunityIds,
  useMyCommunityIds,
} from "@/lib/communities";
import { uploadAudio } from "@/lib/audio";
import { uploadImage } from "@/lib/media";
import { useBlockedIds, useMe } from "@/lib/me";
import { useMemberDirectory } from "@/lib/members";
import { canModerate } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/_app/comunidades/$communityId")({
  head: () => ({ meta: [
    { title: "Chat e chamadas de voz — MiauCraft" },
    { name: "description", content: "Converse por mensagens e chamadas de voz nas comunidades do MiauCraft." },
    { property: "og:title", content: "Chat e chamadas de voz — MiauCraft" },
    { property: "og:description", content: "Converse por mensagens e chamadas de voz nas comunidades do MiauCraft." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Chat,
});

const MESSAGE_SELECT =
  "id, content, image_url, audio_url, audio_seconds, sticker_id, sticker:stickers(id, image_url), pinned, deleted, edited_at, created_at, author_id, reply_to, mentions, author:profiles!messages_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font), message_reactions(emoji, user_id), message_favorites(user_id), message_poll_options(id, label, position, message_poll_votes(user_id, voter:profiles(display_name)))";

type Message = {
  id: string;
  content: string;
  image_url: string | null;
  audio_url: string | null;
  audio_seconds: number | null;
  sticker_id: string | null;
  sticker: { id: string; image_url: string } | null;
  pinned: boolean;
  deleted: boolean;
  edited_at: string | null;
  created_at: string;
  author_id: string;
  reply_to: string | null;
  mentions: string[];
  author: Author;
  message_reactions: { emoji: string; user_id: string }[];
  message_favorites: { user_id: string }[];
  message_poll_options: {
    id: string;
    label: string;
    position: number;
    message_poll_votes: { user_id: string; voter?: { display_name: string } | null }[];
  }[];
};

const MAX_POLL_OPTIONS = 4;
const mediaLabel = (m: { image_url: string | null; audio_url: string | null; sticker_id?: string | null }) =>
  m.image_url ? "📷 imagem" : m.audio_url ? "🎤 áudio" : m.sticker_id ? "Sticker" : "";
const snippet = (m: Pick<Message, "content" | "image_url" | "audio_url" | "deleted" | "sticker_id">) =>
  m.deleted ? "Mensagem excluída" : m.content || mediaLabel(m);

/**
 * Light signals between the people with this chat open: who is typing, and "something changed"
 * (a reaction or a vote), so everybody refreshes. Only member ids travel, never names or text.
 */
function useChatSignals(communityId: string, myId: string | undefined, onChanged: () => void) {
  const [typing, setTyping] = useState<Record<string, number>>({});
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTyping = useRef(0);
  const onChangedRef = useRef(onChanged);
  onChangedRef.current = onChanged;

  useEffect(() => {
    if (!myId) return;
    const channel = supabase
      .channel(`chat-signals-${communityId}`)
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const id: unknown = payload?.["id"];
        if (typeof id === "string" && id !== myId) setTyping((t) => ({ ...t, [id]: Date.now() + 3500 }));
      })
      .on("broadcast", { event: "changed" }, () => onChangedRef.current())
      .subscribe();
    channelRef.current = channel;
    const timer = window.setInterval(() => {
      setTyping((t) => {
        const now = Date.now();
        const alive = Object.entries(t).filter(([, until]) => until > now);
        return alive.length === Object.keys(t).length ? t : Object.fromEntries(alive);
      });
    }, 1000);
    return () => {
      window.clearInterval(timer);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [communityId, myId]);

  const send = (event: "typing" | "changed") =>
    void channelRef.current?.send({ type: "broadcast", event, payload: { id: myId } });

  return {
    typingIds: Object.keys(typing),
    stopTyping: (id: string) => setTyping(({ [id]: _gone, ...rest }) => rest),
    sendTyping: () => {
      if (Date.now() - lastTyping.current < 2000) return;
      lastTyping.current = Date.now();
      send("typing");
    },
    sendChanged: () => send("changed"),
  };
}

function Chat() {
  const { communityId } = Route.useParams();
  const { data: me } = useMe();
  const qc = useQueryClient();
  const blocked = useBlockedIds();
  const directory = useMemberDirectory();
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [poll, setPoll] = useState<string[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rulesDraft, setRulesDraft] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchFor, setSearchFor] = useState("");
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [stickerOpen, setStickerOpen] = useState<string | null>(null);
  // "Mensagem excluída" shows for a few seconds, then the message leaves the chat.
  const [justDeleted, setJustDeleted] = useState<string[]>([]);
  const seenAlive = useRef(new Set<string>());
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // After choosing "Responder" the typing box gets the focus instead of the menu button.
  const focusInputAfterMenu = useRef(false);
  const key = ["messages", communityId];
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const signals = useChatSignals(communityId, me?.id, refresh);

  const community = useQuery({
    queryKey: ["community", communityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communities")
        .select("*, community_members(count)")
        .eq("id", communityId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const messages = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select(MESSAGE_SELECT)
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(150);
      if (error) throw error;
      return (data as unknown as Message[]).reverse();
    },
  });

  const pinned = useQuery({
    queryKey: ["messages", communityId, "pinned"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, content, image_url, audio_url, sticker_id, author:profiles!messages_author_id_fkey(display_name)")
        .eq("community_id", communityId)
        .eq("pinned", true)
        .eq("deleted", false)
        .order("created_at")
        .limit(20);
      if (error) throw error;
      return data;
    },
  });

  const found = useQuery({
    queryKey: ["messages", communityId, "search", searchFor],
    enabled: searchOpen && searchFor.length >= 2,
    queryFn: async () => {
      const pattern = `%${searchFor.replace(/[\\%_]/g, "\\$&")}%`;
      const { data, error } = await supabase
        .from("messages")
        .select(
          "id, content, created_at, author_id, author:profiles!messages_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font)",
        )
        .eq("community_id", communityId)
        .eq("deleted", false)
        .ilike("content", pattern)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const favorites = useQuery({
    queryKey: ["messages", communityId, "favorites"],
    enabled: favoritesOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_favorites")
        .select(
          "created_at, message:messages!inner(id, content, image_url, audio_url, audio_seconds, sticker:stickers(id, image_url), created_at, author_id, author:profiles!messages_author_id_fkey(id, display_name, avatar_url, avatar_frame, name_color, name_color_2, name_font))",
        )
        .eq("message.community_id", communityId)
        .eq("message.deleted", false)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    for (const m of messages.data ?? []) {
      if (!m.deleted) seenAlive.current.add(m.id);
      else if (seenAlive.current.delete(m.id)) {
        setJustDeleted((l) => [...l, m.id]);
        window.setTimeout(() => setJustDeleted((l) => l.filter((id) => id !== m.id)), DELETED_VISIBLE_MS);
      }
    }
  }, [messages.data]);

  // Live updates: new, edited and deleted messages of this community only.
  useEffect(() => {
    const filter = `community_id=eq.${communityId}`;
    const onMessage = (payload: { new: unknown }) => {
      const author = (payload.new as { author_id?: string } | null)?.author_id;
      if (author) signals.stopTyping(author);
      qc.invalidateQueries({ queryKey: ["messages", communityId] });
    };
    const channel = supabase
      .channel(`chat-${communityId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter }, onMessage)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter }, onMessage)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId, qc]);

  // A new last message scrolls down and marks the chat as read.
  const count = messages.data?.length ?? 0;
  const lastId = messages.data?.[count - 1]?.id;
  const myId = me?.id;
  useEffect(() => {
    if (!myId || !messages.isSuccess) return;
    bottom.current?.scrollIntoView({ block: "end" });
    supabase
      .from("community_reads")
      .upsert({ user_id: myId, community_id: communityId, last_read_at: new Date().toISOString() })
      .then(() => qc.invalidateQueries({ queryKey: ["unread"] }));
  }, [myId, communityId, lastId, qc, messages.isSuccess]);

  const onError = (e: Error) => toast.error(friendlyError(e));

  const send = useMutation({
    mutationFn: async () => {
      if (!me) return false;
      const body = text.trim().slice(0, 2000);
      const options = poll ? poll.map((o) => o.trim()).filter(Boolean) : [];
      if (poll && options.length < 2) throw new Error("A enquete precisa de pelo menos 2 opções.");
      if (poll && !body) throw new Error("Escreva a pergunta da enquete.");
      if (!body && !file) return false;
      const image_url = file ? await uploadImage(me.id, file) : null;
      const { data, error } = await supabase
        .from("messages")
        .insert({
          community_id: communityId,
          author_id: me.id,
          content: body,
          image_url,
          reply_to: replyTo?.id ?? null,
          mentions: mentionedIds(body, directory)
            .filter((id) => id !== me.id)
            .slice(0, 20),
        })
        .select("id")
        .single();
      if (error) throw error;
      if (options.length > 0) {
        const res = await supabase
          .from("message_poll_options")
          .insert(options.map((label, position) => ({ message_id: data.id, label, position })));
        if (res.error) {
          await supabase.rpc("delete_message", { _id: data.id });
          throw res.error;
        }
      }
      return true;
    },
    onSuccess: (sent) => {
      if (!sent) return;
      setText("");
      setFile(null);
      setReplyTo(null);
      setPoll(null);
      refresh();
      signals.sendChanged();
    },
    onError,
  });

  const sendSticker = useMutation({
    mutationFn: async (stickerId: string) => {
      if (!me) return;
      const { error } = await supabase
        .from("messages")
        .insert({
          community_id: communityId,
          author_id: me.id,
          content: "",
          sticker_id: stickerId,
          reply_to: replyTo?.id ?? null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      setReplyTo(null);
      refresh();
      signals.sendChanged();
    },
    onError,
  });

  const sendAudio = useMutation({
    mutationFn: async (take: { blob: Blob; seconds: number }) => {
      if (!me) return;
      const audio_url = await uploadAudio(me.id, take.blob);
      const { error } = await supabase.from("messages").insert({
        community_id: communityId,
        author_id: me.id,
        content: "",
        audio_url,
        audio_seconds: take.seconds,
        reply_to: replyTo?.id ?? null,
      });
      if (error) {
        await supabase.storage.from("media").remove([audio_url]);
        throw error;
      }
    },
    onSuccess: () => {
      setRecordingAudio(false);
      setReplyTo(null);
      refresh();
      signals.sendChanged();
    },
    onError,
  });

  const edit = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      const { error } = await supabase.rpc("edit_message", { _id: editing.id, _content: editing.text });
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(null);
      refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("delete_message", { _id: id });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const pin = useMutation({
    mutationFn: async (v: { id: string; pinned: boolean }) => {
      const { error } = await supabase.rpc("set_message_pinned", { _id: v.id, _pinned: v.pinned });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const favorite = useMutation({
    mutationFn: async (v: { id: string; on: boolean }) => {
      if (!me) return;
      const { error } = v.on
        ? await supabase.from("message_favorites").upsert({ message_id: v.id, user_id: me.id })
        : await supabase.from("message_favorites").delete().eq("message_id", v.id).eq("user_id", me.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.on ? "Mensagem guardada nas favoritas." : "Mensagem tirada das favoritas.");
      refresh();
    },
    onError,
  });

  const react = useMutation({
    mutationFn: async (v: { message: Message; emoji: string }) => {
      if (!me) return;
      const mine = v.message.message_reactions.some((r) => r.emoji === v.emoji && r.user_id === me.id);
      const { error } = mine
        ? await supabase
            .from("message_reactions")
            .delete()
            .eq("message_id", v.message.id)
            .eq("user_id", me.id)
            .eq("emoji", v.emoji)
        : await supabase.from("message_reactions").insert({ message_id: v.message.id, user_id: me.id, emoji: v.emoji });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      signals.sendChanged();
    },
    onError,
  });

  const vote = useMutation({
    mutationFn: async (v: { messageId: string; optionId: string; mine: string | undefined }) => {
      if (!me) return;
      if (v.mine) {
        const { error } = await supabase
          .from("message_poll_votes")
          .delete()
          .eq("message_id", v.messageId)
          .eq("user_id", me.id);
        if (error) throw error;
      }
      if (v.mine !== v.optionId) {
        const { error } = await supabase
          .from("message_poll_votes")
          .insert({ message_id: v.messageId, user_id: me.id, option_id: v.optionId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      refresh();
      signals.sendChanged();
    },
    onError,
  });

  const saveRules = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("set_community_rules", { _id: communityId, _rules: rulesDraft ?? "" });
      if (error) throw error;
    },
    onSuccess: () => {
      setRulesDraft(null);
      qc.invalidateQueries({ queryKey: ["community", communityId] });
      toast.success("Regras salvas.");
    },
    onError,
  });

  const report = useMutation({
    mutationFn: async (id: string) => {
      if (!me) return;
      const reason = window.prompt("Por que você está denunciando esta mensagem?");
      if (reason === null) return;
      const { error } = await supabase
        .from("message_reports")
        .insert({ message_id: id, reporter_id: me.id, reason: reason.trim().slice(0, 500) });
      if (error) throw error;
      toast.success("Denúncia enviada para a moderação.");
    },
    onError,
  });

  const block = useMutation({
    mutationFn: async (userId: string) => {
      if (!me) return;
      const { error } = await supabase.from("user_blocks").insert({ blocker_id: me.id, blocked_id: userId });
      if (error) throw error;
      toast.success("Usuário bloqueado. Você não verá mais as mensagens dele.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["blocks"] });
      qc.invalidateQueries({ queryKey: ["blocks-detail"] });
    },
    onError,
  });

  const unblocked = messages.data?.filter((m) => !blocked.includes(m.author_id)) ?? [];
  const visible = unblocked.filter((m) => isShownInChat(m, justDeleted));
  const byId = new Map(unblocked.map((m) => [m.id, m]));
  const nameOf = (id: string) => directory.find((p) => p.id === id)?.display_name;
  const members = useCommunityMembers(communityId);
  const [membersOpen, setMembersOpen] = useState(false);
  // Site staff, who created the community and the admins chosen for it moderate this chat.
  const staff =
    !!me &&
    canManageCommunity({
      staff: canModerate(me.role),
      isCreator: community.data?.created_by === me.id,
      communityRole: members.data?.find((m) => m.user_id === me.id)?.role,
    });
  const canPin =
    !!me &&
    canPinMessages({
      siteAdmin: me.role === "admin",
      isCreator: community.data?.created_by === me.id,
      communityRole: members.data?.find((m) => m.user_id === me.id)?.role,
    });
  const canEditRules = staff;
  const rules = community.data?.rules ?? "";
  const joined = useMyCommunityIds();
  const isMember = !!joined?.includes(communityId);
  const membership = useMembership();
  const isMuted = useMutedCommunityIds().includes(communityId);
  const mute = useMuteCommunity();
  const myInvite = useMyInvites().data?.find((i) => i.community_id === communityId);
  const declineInvite = useDeclineInvite();

  const typingNames = signals.typingIds.filter((id) => !blocked.includes(id)).flatMap((id) => nameOf(id) ?? []);

  // Marking someone: typing "@" opens the list of members.
  const mention = activeMention(text, caret);
  const suggestions = mention
    ? directory.filter((p) => p.id !== me?.id && p.display_name.toLowerCase().includes(mention.query)).slice(0, 6)
    : [];
  const pickMention = (name: string) => {
    if (!mention) return;
    const next = `${text.slice(0, mention.start)}@${name} ${text.slice(caret)}`;
    const at = mention.start + name.length + 2;
    setText(next);
    setCaret(at);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(at, at);
    });
  };

  const goTo = (id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("bg-secondary");
    window.setTimeout(() => el.classList.remove("bg-secondary"), 1500);
  };

  return (
    <div className="flex h-[calc(100dvh-11rem)] md:h-[calc(100dvh-9.5rem)] flex-col overflow-hidden rounded-sm border border-border bg-card shadow-block">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border p-3">
        <Link
          to="/comunidades"
          aria-label="Voltar às comunidades"
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <button
          type="button"
          disabled={!community.data}
          onClick={() => setInfoOpen(true)}
          aria-label="Ver detalhes da comunidade"
          className="flex min-w-0 flex-1 items-center gap-3 rounded-sm text-left hover:opacity-80"
        >
          {community.data && (
            <CommunityImage path={community.data.image_url} name={community.data.name} className="size-10" />
          )}
          <span className="min-w-0">
            <span role="heading" aria-level={1} className="block truncate font-display text-xl font-bold">
              {community.data?.name ?? "Comunidade"}
            </span>
            {community.data && (
              <span className="block truncate text-xs font-semibold text-secondary-foreground">
                {membersLabel(community.data.community_members[0]?.count ?? 0)} · assunto: {community.data.topic}
              </span>
            )}
          </span>
        </button>
        <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label="Mensagens favoritas"
            aria-pressed={favoritesOpen}
            onClick={() => setFavoritesOpen((o) => !o)}
          >
            <Star className={cn(favoritesOpen && "fill-gold text-gold")} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label="Pesquisar mensagens"
            aria-pressed={searchOpen}
            onClick={() => setSearchOpen((o) => !o)}
          >
            <Search />
          </Button>
          <Button variant="outline" size="sm" aria-label="Membros" onClick={() => setMembersOpen(true)}>
            <Users /> <span className="hidden sm:inline">Membros</span>
          </Button>
          <Button variant="outline" size="sm" aria-label="Regras" onClick={() => setRulesOpen((o) => !o)}>
            <ScrollText /> <span className="hidden sm:inline">Regras</span>
          </Button>
          {isMember && (
            <Button
              variant="outline"
              size="sm"
              aria-pressed={isMuted}
              disabled={mute.isPending}
              onClick={() => mute.mutate({ communityId, muted: !isMuted })}
            >
              {isMuted ? <BellOff /> : <Bell />}
              <span className="hidden sm:inline">{isMuted ? "Silenciada" : "Silenciar"}</span>
              <span className="sr-only sm:hidden">
                {isMuted ? "Ligar avisos da comunidade" : "Silenciar comunidade"}
              </span>
            </Button>
          )}
          {joined && (
            <Button
              size="sm"
              variant={isMember ? "outline" : "default"}
              disabled={membership.isPending}
              onClick={() => {
                if (!isMember) return membership.mutate({ communityId, join: true });
                void confirmAction("Sair desta comunidade?", "Você pode entrar de novo quando quiser.").then((ok) => {
                  if (ok) membership.mutate({ communityId, join: false });
                });
              }}
            >
              {isMember ? (
                <>
                  <LogOut /> Sair
                </>
              ) : (
                <>
                  <LogIn /> Entrar
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {me && community.data && <CommunityVoice key={communityId} communityId={communityId} userId={me.id} isMember={isMember} />}

      {community.data && (
        <CommunityInfo
          open={infoOpen}
          onOpenChange={setInfoOpen}
          community={community.data}
          canEdit={staff}
          onOpenMembers={() => {
            setInfoOpen(false);
            setMembersOpen(true);
          }}
        />
      )}
      {community.data && (
        <CommunityMembers
          open={membersOpen}
          onOpenChange={setMembersOpen}
          communityId={communityId}
          communityName={community.data.name}
          creatorId={community.data.created_by}
        />
      )}

      <StickerDialog stickerId={stickerOpen} onClose={() => setStickerOpen(null)} />

      {searchOpen && (
        <form
          className="flex gap-2 border-b border-border bg-muted/60 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            setSearchFor(searchText.trim());
          }}
        >
          <Input
            autoFocus
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Pesquisar nas mensagens…"
            aria-label="Pesquisar nas mensagens"
            maxLength={80}
            className="bg-card"
          />
          <Button type="submit" size="sm" disabled={searchText.trim().length < 2}>
            Buscar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Fechar pesquisa"
            onClick={() => {
              setSearchOpen(false);
              setSearchText("");
              setSearchFor("");
            }}
          >
            <X />
          </Button>
        </form>
      )}

      {rulesOpen && (
        <div className="space-y-2 border-b border-border bg-secondary/50 p-3 text-sm">
          {rulesDraft !== null ? (
            <>
              <Textarea
                value={rulesDraft}
                onChange={(e) => setRulesDraft(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Escreva as regras desta comunidade…"
                className="bg-card"
              />
              <div className="flex gap-2">
                <Button size="sm" disabled={saveRules.isPending} onClick={() => saveRules.mutate()}>
                  Salvar regras
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRulesDraft(null)}>
                  Cancelar
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="whitespace-pre-wrap break-words">
                {rules || "Esta comunidade ainda não tem regras escritas."}
              </p>
              {canEditRules && (
                <Button size="sm" variant="outline" onClick={() => setRulesDraft(rules)}>
                  <Pencil /> Editar regras
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {(pinned.data?.length ?? 0) > 0 && (
        <ul className="max-h-32 space-y-1 overflow-y-auto border-b border-border bg-accent/60 p-2 text-sm">
          {pinned.data?.map((p) => (
            <li key={p.id} className="flex items-start gap-2">
              <Pin className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="min-w-0 flex-1 break-words">
                <span className="font-bold">{p.author?.display_name ?? "Jogador"}: </span>
                {p.content || mediaLabel(p)}
              </p>
              {canPin && (
                <button aria-label="Desafixar mensagem" onClick={() => pin.mutate({ id: p.id, pinned: false })}>
                  <PinOff className="size-4 text-muted-foreground hover:text-destructive" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {favoritesOpen ? (
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
              <Star className="size-4 fill-gold text-gold" /> Suas mensagens favoritas desta comunidade
            </p>
            <Button size="sm" variant="ghost" onClick={() => setFavoritesOpen(false)}>
              <X /> Fechar
            </Button>
          </div>
          {favorites.isLoading && <Loading />}
          {favorites.isSuccess && favorites.data.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              Nenhuma favorita ainda. Abra os três pontinhos de uma mensagem e escolha “Favoritar”.
            </p>
          )}
          {favorites.data
            ?.filter((f) => !blocked.includes(f.message.author_id))
            .map(({ message: m }) => (
              <div key={m.id} className="flex gap-2 rounded-sm bg-muted p-2">
                <UserAvatar
                  name={m.author?.display_name ?? "Jogador"}
                  path={m.author?.avatar_url ?? null}
                  frame={m.author?.avatar_frame ?? null}
                  className="size-8"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{m.author?.display_name ?? "Jogador"}</span>{" "}
                    <AdminCrown userId={m.author_id} /> · {timeAgo(m.created_at)}
                  </p>
                  {m.content && <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>}
                  {m.image_url && (
                    <div className="mt-1">
                      <StoredImage path={m.image_url} alt="Imagem da mensagem favorita" small />
                    </div>
                  )}
                  {m.audio_url && (
                    <AudioMessage path={m.audio_url} seconds={m.audio_seconds ?? 1} label="áudio da mensagem favorita" className="mt-1" />
                  )}
                  {m.sticker && <StickerImage path={m.sticker.image_url} className="mt-1 w-24" />}
                </div>
                <button
                  type="button"
                  aria-label="Tirar das favoritas"
                  disabled={favorite.isPending}
                  onClick={() => favorite.mutate({ id: m.id, on: false })}
                  className="self-start text-muted-foreground hover:text-destructive"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
        </div>
      ) : searchOpen && searchFor.length >= 2 ? (
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          <p className="text-sm font-bold text-muted-foreground">
            {found.isLoading
              ? "Procurando…"
              : `${found.data?.length ?? 0} ${found.data?.length === 1 ? "mensagem encontrada" : "mensagens encontradas"} com “${searchFor}”`}
          </p>
          {found.data
            ?.filter((m) => !blocked.includes(m.author_id))
            .map((m) => (
              <div key={m.id} className="flex gap-2 rounded-sm bg-muted p-2">
                <UserAvatar
                  name={m.author?.display_name ?? "Jogador"}
                  path={m.author?.avatar_url ?? null}
                  frame={m.author?.avatar_frame ?? null}
                  className="size-8"
                />
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{m.author?.display_name ?? "Jogador"}</span>{" "}
                    <AdminCrown userId={m.author_id} /> · {timeAgo(m.created_at)}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-sm">{m.content}</p>
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {messages.isLoading && <Loading />}
          {messages.isError && <p className="text-destructive">Não foi possível carregar as mensagens.</p>}
          {messages.isSuccess && visible.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">Nenhuma mensagem ainda. Comece a conversa!</p>
          )}
          {visible.map((m) => {
            const mine = m.author_id === me?.id;
            const authorName = m.author?.display_name ?? "Jogador";
            const parent = m.reply_to ? byId.get(m.reply_to) : undefined;
            const marksMe = !!me && m.mentions.includes(me.id);
            const mentionNames = m.mentions.flatMap((id) => nameOf(id) ?? []);
            const isFavorite = !m.deleted && m.message_favorites.length > 0;
            const emojis = REACTIONS.filter((e) => m.message_reactions.some((r) => r.emoji === e));
            return (
              <div
                key={m.id}
                id={`msg-${m.id}`}
                className={cn("flex gap-2 rounded-sm p-1 transition-colors", marksMe && !m.deleted && "bg-accent/60")}
              >
                <UserAvatar name={authorName} path={m.author?.avatar_url ?? null} frame={m.author?.avatar_frame ?? null} className="size-8" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    <span className={mine ? "font-semibold text-primary" : "font-semibold text-foreground"}>
                      <MemberName profile={m.author} />
                    </span>{" "}
                    <AdminCrown userId={m.author_id} /> · {timeAgo(m.created_at)}
                    {m.edited_at && !m.deleted ? " · editada" : ""}
                    {isFavorite && (
                      <Star aria-label="Favorita" className="ml-1 inline size-3.5 fill-gold align-[-2px] text-gold" />
                    )}
                  </p>
                  {m.reply_to && !m.deleted && (
                    <button
                      type="button"
                      disabled={!parent}
                      onClick={() => parent && goTo(parent.id)}
                      className="mt-0.5 flex max-w-full items-center gap-1.5 rounded-sm border-l-4 border-primary bg-muted px-2 py-1 text-left text-xs text-muted-foreground"
                    >
                      <CornerUpLeft className="size-3 shrink-0" />
                      <span className="truncate">
                        {parent ? (
                          <>
                            <span className="font-bold">{parent.author?.display_name ?? "Jogador"}: </span>
                            {snippet(parent)}
                          </>
                        ) : (
                          "Resposta a uma mensagem mais antiga"
                        )}
                      </span>
                    </button>
                  )}
                  {m.deleted ? (
                    <p className="text-sm italic text-muted-foreground">Mensagem excluída</p>
                  ) : editing?.id === m.id ? (
                    <form
                      className="mt-1 flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        edit.mutate();
                      }}
                    >
                      <Input
                        autoFocus
                        value={editing.text}
                        maxLength={2000}
                        onChange={(e) => setEditing({ id: m.id, text: e.target.value })}
                      />
                      <Button type="submit" size="sm" disabled={edit.isPending}>
                        Salvar
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                        Cancelar
                      </Button>
                    </form>
                  ) : (
                    <>
                      {m.content && (
                        <p className="whitespace-pre-wrap break-words text-sm">
                          {splitMentions(m.content, mentionNames).map((part, i) =>
                            part.mention ? (
                              <span key={i} className="rounded-sm bg-accent px-1 font-bold text-accent-foreground">
                                {part.text}
                              </span>
                            ) : (
                              part.text
                            ),
                          )}
                        </p>
                      )}
                      {m.image_url && (
                        <div className="mt-1">
                          <StoredImage path={m.image_url} alt={`Imagem enviada por ${authorName}`} small />
                        </div>
                      )}
                      {m.audio_url && (
                        <AudioMessage
                          path={m.audio_url}
                          seconds={m.audio_seconds ?? 1}
                          label={`áudio enviado por ${authorName}`}
                          className="mt-1"
                        />
                      )}
                      {m.sticker ? (
                        <button
                          type="button"
                          aria-label={`Sticker enviado por ${authorName}: ver detalhes`}
                          onClick={() => setStickerOpen(m.sticker?.id ?? null)}
                          className="mt-1 block rounded-md transition-transform hover:scale-105"
                        >
                          <StickerImage path={m.sticker.image_url} className="w-28" />
                        </button>
                      ) : (
                        !m.content &&
                        !m.image_url &&
                        !m.audio_url &&
                        m.message_poll_options.length === 0 && (
                          <p className="text-sm italic text-muted-foreground">Sticker apagado</p>
                        )
                      )}
                      {m.message_poll_options.length > 0 && (
                        <div className="mt-2 max-w-md">
                          <PollBars
                            options={m.message_poll_options.map((o) => ({
                              id: o.id,
                              label: o.label,
                              position: o.position,
                              votes: o.message_poll_votes,
                            }))}
                            myId={me?.id}
                            pending={vote.isPending}
                            onVote={(optionId, chosen) => vote.mutate({ messageId: m.id, optionId, mine: chosen })}
                          />
                        </div>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {emojis.map((emoji) => {
                          const who = m.message_reactions.filter((r) => r.emoji === emoji);
                          const reacted = !!me && who.some((r) => r.user_id === me.id);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              aria-pressed={reacted}
                              aria-label={`Reação ${emoji}: ${who.length}`}
                              disabled={react.isPending}
                              onClick={() => react.mutate({ message: m, emoji })}
                              className={cn(
                                "flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold",
                                reacted
                                  ? "border-primary bg-accent"
                                  : "border-border bg-background hover:border-primary",
                              )}
                            >
                              <span>{emoji}</span> {who.length}
                            </button>
                          );
                        })}
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              aria-label="Reagir"
                              className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                            >
                              <SmilePlus className="size-4" />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent align="start" className="flex w-auto gap-1 p-1.5">
                            {REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                aria-label={`Reagir com ${emoji}`}
                                onClick={() => react.mutate({ message: m, emoji })}
                                className="flex size-9 items-center justify-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-muted"
                              >
                                {emoji}
                              </button>
                            ))}
                          </PopoverContent>
                        </Popover>
                      </div>
                    </>
                  )}
                </div>
                {!m.deleted && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        aria-label="Opções da mensagem"
                        className="self-start text-muted-foreground hover:text-foreground"
                      >
                        <MoreVertical className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      onCloseAutoFocus={(e) => {
                        if (!focusInputAfterMenu.current) return;
                        focusInputAfterMenu.current = false;
                        e.preventDefault();
                        input.current?.focus();
                      }}
                    >
                      {isMember && (
                        <DropdownMenuItem
                          onSelect={() => {
                            setReplyTo(m);
                            focusInputAfterMenu.current = true;
                          }}
                        >
                          <CornerUpLeft /> Responder
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => favorite.mutate({ id: m.id, on: !isFavorite })}>
                        <Star /> {isFavorite ? "Tirar das favoritas" : "Favoritar"}
                      </DropdownMenuItem>
                      {mine && !m.sticker && !m.audio_url && (
                        <DropdownMenuItem onSelect={() => setEditing({ id: m.id, text: m.content })}>
                          <Pencil /> Editar
                        </DropdownMenuItem>
                      )}
                      {canPin && (
                        <DropdownMenuItem onSelect={() => pin.mutate({ id: m.id, pinned: !m.pinned })}>
                          {m.pinned ? <PinOff /> : <Pin />} {m.pinned ? "Desafixar" : "Fixar"}
                        </DropdownMenuItem>
                      )}
                      {(mine || staff) && (
                        <DropdownMenuItem
                          onSelect={() =>
                            void confirmAction("Excluir esta mensagem?").then((ok) => {
                              if (ok) remove.mutate(m.id);
                            })
                          }
                        >
                          <Trash2 /> Excluir
                        </DropdownMenuItem>
                      )}
                      {!mine && (
                        <>
                          <DropdownMenuItem onSelect={() => report.mutate(m.id)}>
                            <Flag /> Denunciar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() =>
                              void confirmAction(
                                "Bloquear esta pessoa?",
                                "Você deixa de ver o que ela escreve. Dá para desbloquear em Editar perfil.",
                              ).then((ok) => {
                                if (ok) block.mutate(m.author_id);
                              })
                            }
                          >
                            <Ban /> Bloquear usuário
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            );
          })}
          <div ref={bottom} />
        </div>
      )}

      <p aria-live="polite" className="h-5 px-3 text-xs italic text-muted-foreground">
        {typingText(typingNames)}
      </p>

      {joined && !isMember ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
          <p className="text-sm text-muted-foreground">
            {myInvite
              ? `${myInvite.inviter?.display_name ?? "Alguém"} convidou você para esta comunidade.`
              : "Entre na comunidade para conversar e receber avisos de mensagens novas."}
          </p>
          <div className="flex gap-2">
            {myInvite && (
              <Button
                variant="outline"
                disabled={declineInvite.isPending}
                onClick={() => declineInvite.mutate(communityId)}
              >
                Recusar
              </Button>
            )}
            <Button disabled={membership.isPending} onClick={() => membership.mutate({ communityId, join: true })}>
              <LogIn /> {myInvite ? "Aceitar convite" : "Entrar na comunidade"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative border-t border-border">
          {suggestions.length > 0 && (
            <ul
              aria-label="Marcar membro"
              className="absolute bottom-full left-3 z-10 mb-1 w-64 max-w-[calc(100%-1.5rem)] overflow-hidden rounded-sm border border-border bg-popover shadow-block"
            >
              {suggestions.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickMention(p.display_name)}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm font-bold hover:bg-muted"
                  >
                    <UserAvatar name={p.display_name} path={p.avatar_url} frame={p.avatar_frame} className="size-6 rounded-full" />
                    <span className="truncate">{p.display_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {replyTo && (
            <p className="flex items-center gap-2 px-3 pt-2 text-xs text-muted-foreground">
              <CornerUpLeft className="size-3 shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                Respondendo a <span className="font-bold">{replyTo.author?.display_name ?? "Jogador"}</span>:{" "}
                {snippet(replyTo)}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancelar resposta">
                <X className="size-3" />
              </button>
            </p>
          )}
          {poll && (
            <div className="space-y-2 px-3 pt-2">
              <p className="text-xs font-bold text-muted-foreground">
                Enquete: escreva a pergunta na mensagem e as opções aqui
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {poll.map((o, i) => (
                  <Input
                    key={i}
                    value={o}
                    maxLength={80}
                    placeholder={`Opção ${i + 1}`}
                    aria-label={`Opção ${i + 1} da enquete`}
                    onChange={(e) => setPoll(poll.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                ))}
              </div>
              {poll.length < MAX_POLL_OPTIONS && (
                <Button type="button" variant="outline" size="sm" onClick={() => setPoll([...poll, ""])}>
                  <Plus /> Adicionar opção
                </Button>
              )}
            </div>
          )}
          {file && (
            <p className="flex items-center gap-2 px-3 pt-2 text-xs text-muted-foreground">
              Imagem: {file.name}
              <button type="button" onClick={() => setFile(null)} aria-label="Remover imagem">
                <X className="size-3" />
              </button>
            </p>
          )}
          {recordingAudio && (
            <VoiceRecorder
              sending={sendAudio.isPending}
              onClose={() => setRecordingAudio(false)}
              onSend={(take) => sendAudio.mutate(take)}
            />
          )}
          <form
            className={cn("flex items-center gap-2 p-3", recordingAudio && "hidden")}
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            <StickerPicker
              disabled={sendSticker.isPending}
              onPick={(id) => sendSticker.mutate(id)}
              onDetails={setStickerOpen}
            />
            <label
              aria-label="Enviar imagem"
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-input hover:bg-muted"
            >
              <ImagePlus className="size-4" />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              type="button"
              aria-label="Criar enquete"
              aria-pressed={!!poll}
              onClick={() => setPoll(poll ? null : ["", ""])}
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full border border-input hover:bg-muted",
                poll && "border-primary bg-accent text-accent-foreground",
              )}
            >
              <BarChart3 className="size-4" />
            </button>
            <Input
              ref={input}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setCaret(e.target.selectionStart ?? e.target.value.length);
                if (e.target.value) signals.sendTyping();
              }}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
              onKeyDown={(e) => {
                const first = suggestions[0];
                if (e.key === "Enter" && first) {
                  e.preventDefault();
                  pickMention(first.display_name);
                }
              }}
              placeholder={
                poll
                  ? "Pergunta da enquete…"
                  : community.data
                    ? `Mensagem sobre ${community.data.topic.toLowerCase()}… use @ para marcar alguém`
                    : "Mensagem…"
              }
              maxLength={2000}
            />
            {!text.trim() && !file && !poll ? (
              <Button type="button" onClick={() => setRecordingAudio(true)} aria-label="Gravar áudio">
                <Mic />
              </Button>
            ) : (
              <Button type="submit" disabled={send.isPending || (!text.trim() && !file)} aria-label="Enviar mensagem">
                <Send />
              </Button>
            )}
          </form>
        </div>
      )}
    </div>
  );
}

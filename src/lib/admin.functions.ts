import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Permanently removes a member's account and everything they wrote. ADM only. */
export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => {
    if (typeof input?.userId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.userId)) {
      throw new Error("Membro inválido");
    }
    return { userId: input.userId };
  })
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error } = await context.supabase.rpc("is_admin");
    if (error || !isAdmin) throw new Error("Apenas administradores podem remover membros");
    if (data.userId === context.userId) throw new Error("Você não pode remover a própria conta");
    const { data: people } = await context.supabase.from("profiles").select("id, display_name").in("id", [data.userId, context.userId]);
    const nameOf = (id: string) => people?.find((p) => p.id === id)?.display_name ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: delError } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (delError) throw new Error("Não foi possível remover o membro");
    // Kept in the administration log; a failure here must not undo the removal.
    await supabaseAdmin.from("admin_log").insert({
      actor_id: context.userId,
      actor_name: nameOf(context.userId),
      action: "member_removed",
      target: nameOf(data.userId),
    });
    return { ok: true };
  });

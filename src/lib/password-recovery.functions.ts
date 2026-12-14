import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { newRecoveryCode, recoveryHash, recoveryPassword } from "@/lib/password-recovery";

export const approvePasswordRecovery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => {
    if (!/^[a-f0-9-]{36}$/i.test(input?.id ?? "")) throw new Error("Pedido inválido.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: admin, error } = await context.supabase.rpc("is_admin");
    if (error || !admin) throw new Error("Somente ADMs podem liberar a recuperação.");
    const code = newRecoveryCode();
    const { error: decisionError } = await context.supabase.rpc("decide_password_recovery", { _id: data.id, _hash: await recoveryHash(code) });
    if (decisionError) throw new Error("Não foi possível liberar este pedido.");
    return { code };
  });

export const resetRecoveredPassword = createServerFn({ method: "POST" })
  .inputValidator(recoveryPassword)
  .handler(async ({ data }) => {
    // A recovery code is a scoped, expiring capability, not an account session.
    const hash = await recoveryHash(data.code);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: requestId, error: claimError } = await supabaseAdmin.rpc("claim_password_recovery", { _login: data.nick, _hash: hash });
    if (claimError || !requestId) throw new Error("Código inválido, vencido ou já utilizado. Peça uma nova liberação ao ADM.");
    let succeeded = false;
    try {
      const { data: request, error: readError } = await supabaseAdmin.from("password_recoveries").select("user_id").eq("id", requestId).single();
      if (readError || !request) throw new Error("Não foi possível recuperar este pedido. Tente novamente.");
      const { error } = await supabaseAdmin.auth.admin.updateUserById(request.user_id, { password: data.password });
      if (error) throw new Error("O serviço de contas não conseguiu trocar a senha. Tente novamente; o código não foi consumido.");
      succeeded = true;
    } finally {
      const { error } = await supabaseAdmin.rpc("finish_password_recovery", { _id: requestId, _success: succeeded });
      if (error) throw new Error(succeeded ? "A senha foi alterada, mas não foi possível finalizar o pedido. Entre com a nova senha e avise um ADM." : "Não foi possível finalizar a tentativa. Peça uma nova liberação ao ADM.");
    }
    return { ok: true };
  });
/**
 * Aviso de "vídeo pronto" (só servidor). Vai pelos canais que estiverem ligados:
 * - WhatsApp, se a pessoa vinculou o número na Aura. Atenção: o WhatsApp só deixa a empresa mandar texto livre
 *   até 24 h depois da última mensagem da pessoa; fora disso precisa de um modelo de mensagem aprovado pela Meta.
 * - E-mail, se RESEND_API_KEY e RESEND_FROM estiverem configurados (serviço Resend).
 * O navegador também avisa sozinho quando a aba está aberta (Notificação do navegador, na tela do Studio).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { enviarTexto, whatsappConfigurado } from "./whatsapp";
import { siteUrl } from "./seo";
import { log } from "./log";
import { enderecoServico } from "./simulacao";

export async function notificarPronto(admin: SupabaseClient, userId: string, lang: string) {
  const { data: perfil } = await admin.from("studio_perfil").select("avisar").eq("user_id", userId).maybeSingle();
  if (perfil && perfil.avisar === false) return;
  const en = lang === "en";
  const link = `${siteUrl()}/app/studio`;
  const texto = en ? `Your Aura Studio video is ready. See it and download: ${link}` : `Seu vídeo do Aura Studio ficou pronto. Veja e baixe aqui: ${link}`;

  if (whatsappConfigurado()) {
    const { data: w } = await admin.from("whatsapp_vinculos").select("telefone").eq("user_id", userId).maybeSingle();
    if (w?.telefone) await enviarTexto(w.telefone, texto).catch((err) => log.warn("studio_aviso_whatsapp_falhou", { err }));
  }
  const chave = process.env.RESEND_API_KEY;
  const de = process.env.RESEND_FROM;
  if (chave && de) {
    const { data: u } = await admin.auth.admin.getUserById(userId);
    const email = u?.user?.email;
    if (email) {
      // Na simulação local (lib/simulacao.ts), AURA_SIM_RESEND_URL troca a base pela imitação.
      await fetch(`${enderecoServico("AURA_SIM_RESEND_URL", "https://api.resend.com")}/emails`, {
        method: "POST",
        headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: de,
          to: [email],
          subject: en ? "Your video is ready" : "Seu vídeo ficou pronto",
          text: texto,
          html: `<p style="font-family:sans-serif;font-size:16px">${en ? "Your Aura Studio video is ready." : "Seu vídeo do Aura Studio ficou pronto."}</p><p><a href="${link}" style="font-family:sans-serif;font-size:16px">${en ? "See and download" : "Ver e baixar"}</a></p>`,
        }),
        signal: AbortSignal.timeout(10_000),
      }).catch((err) => log.warn("studio_aviso_email_falhou", { err }));
    }
  }
}

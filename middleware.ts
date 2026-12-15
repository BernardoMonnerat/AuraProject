import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

// Only the routes that read the session. The landing page and static assets skip the auth round-trip.
// /api/arquivo fica de fora: o middleware corta o corpo em 10 MB, e o envio de arquivo (até 10 MB + o envelope do
// multipart) chegava cortado e dava "ilegível". A rota confere a conta sozinha (e lá a sessão também se renova).
export const config = {
  matcher: ["/app/:path*", "/api/chat", "/api/uso", "/api/equipe/:path*", "/api/whatsapp/vincular", "/api/divergencia", "/convite/:path*", "/api/checkout/:path*", "/api/studio", "/api/studio/:path*", "/api/code/ia", "/api/code/projetos/:path*", "/api/code/publicar", "/api/account/:path*", "/api/seguranca/:path*", "/api/afiliados", "/api/afiliados/:path*", "/login", "/login/verificar", "/auth/:path*"],
};

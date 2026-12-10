import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

// Only the routes that read the session. The landing page and static assets skip the auth round-trip.
export const config = {
  matcher: ["/app/:path*", "/api/chat", "/api/uso", "/api/equipe/:path*", "/api/whatsapp/vincular", "/api/arquivo", "/api/divergencia", "/convite/:path*", "/api/checkout/:path*", "/api/studio", "/api/studio/:path*", "/api/account/:path*", "/login", "/auth/:path*"],
};

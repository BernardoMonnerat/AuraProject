import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Paths that require a signed-in user. */
// /app e /api/chat são abertos: sem conta, a pessoa usa a Aura como visitante (plano "visitante").
const PROTECTED = ["/app/c", "/app/settings", "/app/projects", "/app/equipe", "/api/account", "/api/equipe"];

function isProtectedPath(path: string) {
  return PROTECTED.some((p) => path === p || path.startsWith(p + "/"));
}

function apiError(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

function redirectTo(request: NextRequest, pathname: string, search = "") {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  return NextResponse.redirect(url);
}

/**
 * Refreshes the auth session cookie and protects /app and the private API routes.
 * Never throws: a missing configuration or a Supabase outage degrades to a clear message,
 * not a crashed request.
 */
export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isProtected = isProtectedPath(path);
  const isApi = path.startsWith("/api");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("[aura][ALERT] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set.");
    if (isApi) return apiError("service_unavailable", "Server is not configured.", 503);
    if (isProtected) return redirectTo(request, "/login", "?error=config");
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let user: { id: string } | null = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (err) {
    console.error("[aura] session check failed", err);
    if (isApi && isProtected) return apiError("service_unavailable", "Could not verify your session.", 503);
    if (isProtected) return redirectTo(request, "/login", "?error=unavailable");
    return response;
  }

  if (!user && isProtected) {
    if (isApi) return apiError("unauthorized", "Please sign in.", 401);
    return redirectTo(request, "/login", `?next=${encodeURIComponent(path)}`);
  }

  if (user && path === "/login") {
    return redirectTo(request, "/app");
  }

  return response;
}

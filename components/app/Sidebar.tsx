"use client";

import FotoComGorro from "@/components/natal/FotoComGorro";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2,
  Puzzle,
  Plus,
  Search,
  MessageSquare,
  Columns3,
  Layers,
  Clapperboard,
  Sparkles,
  Settings,
  LogOut,
  MoreHorizontal,
  Pencil,
  Archive,
  Trash2,
  Share2, Image as ImageIcon, Code2, ListChecks, Megaphone } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import { createClient } from "@/lib/supabase/client";
import { limparDadosLocais } from "@/lib/limpar-local";
import { cn, groupLabel } from "@/lib/utils";
import type { AppUser, ChatRow } from "@/lib/types";
import { useIdioma, useT } from "./Idioma";
import { usePlano } from "./Plano";
import { Users, LogIn, HandCoins, Headset } from "lucide-react";

const GROUP_ORDER = ["Today", "Yesterday", "Previous 7 days", "Previous 30 days", "Older"];

export default function Sidebar({ user, onNavigate }: { user: AppUser | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const idioma = useIdioma();
  const [chats, setChats] = useState<ChatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const { uso } = usePlano();

  const load = useCallback(async () => {
    if (!user) {
      // Visitante: nada salvo no banco, então não há histórico para listar.
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("chats")
        .select("id, title, mode, archived, created_at, updated_at")
        .eq("archived", false)
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) {
        console.error("[aura] could not load chats", error);
        setToast(t.sidebar.erroCarregar);
      } else {
        setChats((data as ChatRow[]) ?? []);
      }
    } catch (err) {
      console.error("[aura] could not load chats", err);
      setToast(t.sidebar.erroCarregar);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
    const onChange = () => load();
    window.addEventListener("aura:chats-changed", onChange);
    return () => window.removeEventListener("aura:chats-changed", onChange);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuFor]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? chats.filter((c) => c.title.toLowerCase().includes(q)) : chats;
    const map = new Map<string, ChatRow[]>();
    for (const c of list) {
      const g = groupLabel(c.updated_at);
      map.set(g, [...(map.get(g) ?? []), c]);
    }
    return GROUP_ORDER.filter((g) => map.has(g)).map((g) => [g, map.get(g)!] as const);
  }, [chats, query]);

  const currentId = pathname.startsWith("/app/c/") ? pathname.split("/")[3] : null;

  async function rename(id: string, title: string) {
    const clean = title.trim().slice(0, 80);
    setEditing(null);
    if (!clean) return;
    const supabase = createClient();
    const { error } = await supabase.from("chats").update({ title: clean }).eq("id", id);
    if (error) {
      setToast(t.sidebar.erroRenomear);
      return;
    }
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: clean } : c)));
  }

  async function archive(id: string) {
    setMenuFor(null);
    const supabase = createClient();
    const { error } = await supabase.from("chats").update({ archived: true }).eq("id", id);
    if (error) {
      setToast(t.sidebar.erroArquivar);
      return;
    }
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (currentId === id) router.push("/app");
  }

  async function remove(id: string) {
    setMenuFor(null);
    if (!window.confirm(t.sidebar.confirmarApagar)) return;
    const supabase = createClient();
    const { error } = await supabase.from("chats").delete().eq("id", id);
    if (error) {
      setToast(t.sidebar.erroApagar);
      return;
    }
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (currentId === id) router.push("/app");
  }

  async function signOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error("[aura] sign out failed", err);
    }
    limparDadosLocais();
    router.push("/");
    router.refresh();
  }

  const navItem = (href: string, label: string, Icon: React.ComponentType<{ size?: number; className?: string }>, badge?: string) => {
    const active = pathname === href || (href !== "/app" && pathname.startsWith(`${href}/`));
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[13.5px] transition-colors",
          active ? "bg-ink/[0.07] text-text" : "text-muted hover:bg-ink/[0.04] hover:text-text",
        )}
      >
        <Icon size={16} className={active ? "text-text" : "text-muted"} />
        <span className="flex-1">{label}</span>
        {badge && <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] text-muted">{badge}</span>}
      </Link>
    );
  };

  const initial = (user?.name ?? user?.email ?? "?").slice(0, 1).toUpperCase();
  const nomePlano = uso ? (t.novo.planos[uso.plano] ?? uso.plano) : t.sidebar.planoGratis;
  const detalhePlano = !uso
    ? "…"
    : uso.plano === "visitante" || uso.plano === "free"
      ? t.novo.barra.hoje(uso.hoje.restantes, uso.hoje.limite)
      : t.novo.barra.mes(uso.mesPct);

  return (
    <div className="relative flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <Link href="/app" onClick={onNavigate} aria-label="Aura">
          <AuraWordmark size={12} />
        </Link>
      </div>

      <div className="space-y-2 px-3">
        <Link
          href="/app"
          onClick={onNavigate}
          className="flex h-10 items-center gap-2.5 rounded-xl border border-ink/[0.12] bg-ink/[0.04] px-3 text-sm font-medium text-text transition-colors hover:border-ink/20 hover:bg-ink/[0.07]"
        >
          <Plus size={16} /> {t.sidebar.novoChat}
        </Link>
        <label className="relative block">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.sidebar.buscar}
            aria-label={t.sidebar.buscar}
            className="h-9 w-full rounded-lg border border-transparent bg-ink/[0.04] pl-8 pr-3 text-[13px] text-text placeholder:text-muted/90 focus:border-ink/15 focus:outline-none"
          />
        </label>
      </div>

      {/* Menu e conversas rolam juntos: em tela baixa o plano e a conta continuam visíveis embaixo. */}
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
      {/* Menu em grupos (28/12): conversar, criar, empresa e o resto. Sem "Novo" em tudo e sem item que ainda não funciona. */}
      <nav className="space-y-3 px-3" aria-label={t.sidebar.navApp}>
        {[
          {
            titulo: idioma === "en" ? "Chat" : "Conversar",
            itens: [
              navItem("/app", t.sidebar.chats, MessageSquare),
              navItem("/app/compare", t.sidebar.comparar, Columns3),
              navItem("/app/models", t.sidebar.ias, Layers),
            ],
          },
          {
            titulo: idioma === "en" ? "Create" : "Criar",
            itens: [
              navItem("/app/studio", idioma === "en" ? "Videos · Studio" : "Vídeos · Studio", Clapperboard),
              navItem("/app/imagens", idioma === "en" ? "Images" : "Imagens", ImageIcon),
              navItem("/app/code", idioma === "en" ? "Websites · Aura Code" : "Sites · Aura Code", Code2),
            ],
          },
          {
            titulo: idioma === "en" ? "Business" : "Empresa",
            itens: [
              navItem("/app/empresa", idioma === "en" ? "Company hub" : "Central da empresa", Building2),
              navItem("/app/marketing", "Marketing", Megaphone),
              navItem("/app/tarefas", idioma === "en" ? "Tasks" : "Tarefas", ListChecks),
              user && uso?.plano === "business" ? navItem("/app/equipe", t.novo.sidebar.equipe, Users) : null,
            ],
          },
          {
            titulo: idioma === "en" ? "More" : "Mais",
            itens: [
              navItem("/app/plugins", idioma === "en" ? "Connectors & skills" : "Conectores e skills", Puzzle),
              user ? navItem("/app/afiliados", idioma === "en" ? "Affiliates" : "Afiliados", HandCoins) : null,
              navItem("/app/ajuda", idioma === "en" ? "Help center" : "Central de atendimento", Headset),
            ],
          },
        ].map((g) => (
          <div key={g.titulo}>
            <p className="px-2.5 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted/80">{g.titulo}</p>
            <div className="space-y-px">{g.itens}</div>
          </div>
        ))}
      </nav>

      <div className="mt-3 px-3 pb-2">
        {!user ? (
          <div className="mt-2 rounded-2xl border border-line bg-aura-soft p-3.5">
            <p className="text-[13px] font-medium text-text">{t.novo.sidebar.visitanteTitulo}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{t.novo.sidebar.visitanteTexto}</p>
            <Link href="/login?next=/app" onClick={onNavigate} className="mt-3 flex h-9 items-center justify-center rounded-lg bg-aura-gradient text-[13px] font-medium text-white hover:brightness-110">
              {t.novo.sidebar.criarConta}
            </Link>
            <Link href="/login?next=/app" onClick={onNavigate} className="mt-1.5 flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs text-muted hover:text-text">
              <LogIn size={13} /> {t.novo.sidebar.entrar}
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-2 px-2.5 py-2" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-4 rounded bg-ink/[0.05]" style={{ width: `${80 - i * 15}%` }} />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <p className="px-2.5 py-3 text-xs leading-relaxed text-muted">{query ? t.sidebar.nenhumResultado : t.sidebar.vazio}</p>
        ) : (
          grouped.map(([group, items]) => (
            <div key={group} className="mb-3">
              <p className="px-2.5 pb-1 pt-2 text-[11px] text-muted">{t.sidebar.grupos[group] ?? group}</p>
              {items.map((c) => (
                <div key={c.id} className="group relative">
                  {editing?.id === c.id ? (
                    <input
                      autoFocus
                      value={editing.title}
                      onChange={(e) => setEditing({ id: c.id, title: e.target.value })}
                      onBlur={() => rename(c.id, editing.title)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") rename(c.id, editing.title);
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-9 w-full rounded-lg border border-primary bg-bg px-2.5 text-sm focus:outline-none"
                    />
                  ) : (
                    <Link
                      href={`/app/c/${c.id}`}
                      onClick={onNavigate}
                      aria-current={currentId === c.id ? "page" : undefined}
                      className={cn(
                        "block truncate rounded-lg py-2 pl-2.5 pr-8 text-[13.5px] transition-colors",
                        currentId === c.id ? "bg-ink/[0.07] text-text" : "text-muted hover:bg-ink/[0.04] hover:text-text",
                      )}
                    >
                      {c.title}
                    </Link>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuFor(menuFor === c.id ? null : c.id);
                    }}
                    aria-label={t.sidebar.opcoesChat}
                    aria-haspopup="menu"
                    aria-expanded={menuFor === c.id}
                    className={cn(
                      "absolute right-1 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-ink/10 hover:text-text md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100",
                      menuFor === c.id && "md:opacity-100",
                    )}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                  {menuFor === c.id && (
                    <div role="menu" className="fade-in absolute right-1 top-9 z-20 w-40 rounded-xl border border-line bg-elevated p-1 shadow-elev" onClick={(e) => e.stopPropagation()}>
                      <MenuItem icon={Pencil} label={t.sidebar.renomear} onClick={() => { setMenuFor(null); setEditing({ id: c.id, title: c.title }); }} />
                      <MenuItem icon={Share2} label={t.sidebar.compartilhar} onClick={() => { setMenuFor(null); setToast(t.sidebar.compartilharEmBreve); }} muted />
                      <MenuItem icon={Archive} label={t.sidebar.arquivar} onClick={() => archive(c.id)} />
                      <MenuItem icon={Trash2} label={t.sidebar.apagar} onClick={() => remove(c.id)} danger />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))
        )}
      </div>
      </div>

      <div className="shrink-0 border-t border-line px-3 py-3">
        <Link
          href={user ? "/app/upgrade" : "/precos"}
          onClick={onNavigate}
          className="mb-2 flex items-center gap-2.5 rounded-xl border border-line bg-aura-soft px-3 py-2.5 text-[13px] transition-colors hover:border-ink/15"
        >
          <Sparkles size={15} className="text-primary" />
          <span className="flex-1">
            <span className="block font-medium text-text">{nomePlano}</span>
            <span className="block text-[11px] text-muted">{detalhePlano}</span>
          </span>
        </Link>
        {user && navItem("/app/settings", t.sidebar.configuracoes, Settings)}
        {user && (
        <div className="mt-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2">
          <FotoComGorro size={28} delay={500} className="mt-1.5">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-full bg-aura-gradient text-[12px] font-semibold text-white">{initial}</span>
            )}
          </FotoComGorro>
          <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{user.name ?? user.email}</span>
          <button onClick={signOut} aria-label={t.sidebar.sair} title={t.sidebar.sair} className="rounded-md p-1 text-muted hover:bg-ink/10 hover:text-text">
            <LogOut size={15} />
          </button>
        </div>
        )}
      </div>

      {toast && (
        <div role="status" className="fade-in pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-text shadow-elev">
          {toast}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
  danger,
  muted,
}: {
  icon: React.ComponentType<{ size?: number }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
  muted?: boolean;
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-ink/[0.06]",
        danger ? "text-red-300" : muted ? "text-muted" : "text-text",
      )}
    >
      <Icon size={14} /> {label}
    </button>
  );
}

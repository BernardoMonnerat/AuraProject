"use client";

import { useCallback, useEffect, useState } from "react";
import { CONECTORES, MAX_MINHAS_SKILLS, MAX_SKILLS_ATIVAS, SKILLS_PRONTAS, type ConectorId, type Lang2, type SkillEnviada, type SkillMinha } from "./plugins";

/**
 * Escolhas de plugins da pessoa, guardadas neste navegador (localStorage). Todas as abas ficam em sincronia.
 * Ainda não vão para o banco: em outro aparelho a pessoa liga de novo.
 */
type Estado = { skills: string[]; minhas: SkillMinha[]; conectores: ConectorId[] };

const CHAVE = "aura.plugins.v1";
const EVENTO = "aura-plugins";
const PADRAO: Estado = { skills: [], minhas: [], conectores: ["planilha", "pagina"] };

function ler(): Estado {
  if (typeof window === "undefined") return PADRAO;
  try {
    const j = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
    if (!j || typeof j !== "object") return PADRAO;
    const minhas: SkillMinha[] = Array.isArray(j.minhas)
      ? j.minhas.filter((s: SkillMinha) => s && typeof s.id === "string" && typeof s.nome === "string" && typeof s.instrucoes === "string").slice(0, MAX_MINHAS_SKILLS)
      : [];
    const validasSkills = new Set([...SKILLS_PRONTAS.map((s) => s.id), ...minhas.map((s) => s.id)]);
    const validosCon = new Set(CONECTORES.filter((c) => c.disponivel).map((c) => c.id));
    return {
      skills: Array.isArray(j.skills) ? j.skills.filter((x: string) => validasSkills.has(x)).slice(0, MAX_SKILLS_ATIVAS) : [],
      minhas,
      conectores: Array.isArray(j.conectores) ? j.conectores.filter((x: ConectorId) => validosCon.has(x)) : PADRAO.conectores,
    };
  } catch {
    return PADRAO;
  }
}

export function usePlugins() {
  const [estado, setEstado] = useState<Estado>(PADRAO);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    setEstado(ler());
    setPronto(true);
    const atualizar = () => setEstado(ler());
    window.addEventListener(EVENTO, atualizar);
    window.addEventListener("storage", atualizar);
    return () => {
      window.removeEventListener(EVENTO, atualizar);
      window.removeEventListener("storage", atualizar);
    };
  }, []);

  const salvar = useCallback((mudar: (e: Estado) => Estado) => {
    const novo = mudar(ler());
    try {
      localStorage.setItem(CHAVE, JSON.stringify(novo));
    } catch {
      /* armazenamento cheio ou bloqueado: fica só nesta tela */
    }
    setEstado(novo);
    window.dispatchEvent(new Event(EVENTO));
  }, []);

  /** Liga ou desliga uma skill. Devolve false quando já há o máximo ligado. */
  const alternarSkill = useCallback(
    (id: string) => {
      let ok = true;
      salvar((e) => {
        if (e.skills.includes(id)) return { ...e, skills: e.skills.filter((x) => x !== id) };
        if (e.skills.length >= MAX_SKILLS_ATIVAS) {
          ok = false;
          return e;
        }
        return { ...e, skills: [...e.skills, id] };
      });
      return ok;
    },
    [salvar],
  );

  const alternarConector = useCallback(
    (id: ConectorId) => salvar((e) => ({ ...e, conectores: e.conectores.includes(id) ? e.conectores.filter((x) => x !== id) : [...e.conectores, id] })),
    [salvar],
  );

  const guardarSkill = useCallback(
    (s: SkillMinha) =>
      salvar((e) => {
        const existe = e.minhas.some((x) => x.id === s.id);
        const minhas = existe ? e.minhas.map((x) => (x.id === s.id ? s : x)) : [s, ...e.minhas].slice(0, MAX_MINHAS_SKILLS);
        const skills = existe || e.skills.length >= MAX_SKILLS_ATIVAS ? e.skills : [...e.skills, s.id];
        return { ...e, minhas, skills };
      }),
    [salvar],
  );

  const apagarSkill = useCallback((id: string) => salvar((e) => ({ ...e, minhas: e.minhas.filter((x) => x.id !== id), skills: e.skills.filter((x) => x !== id) })), [salvar]);

  /** O que o chat manda para o servidor: nome e instruções das skills ligadas. */
  const skillsParaEnviar = useCallback(
    (lang: Lang2): SkillEnviada[] =>
      estado.skills
        .map((id) => {
          const p = SKILLS_PRONTAS.find((s) => s.id === id);
          if (p) return { nome: p.nome[lang], instrucoes: p.instrucoes };
          const m = estado.minhas.find((s) => s.id === id);
          return m ? { nome: m.nome, instrucoes: m.instrucoes } : null;
        })
        .filter((x): x is SkillEnviada => !!x),
    [estado],
  );

  return { ...estado, pronto, alternarSkill, alternarConector, guardarSkill, apagarSkill, skillsParaEnviar };
}

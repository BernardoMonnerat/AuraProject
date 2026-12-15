"use client";

import { useCallback, useState } from "react";
import ConfirmarIdentidade from "@/components/seguranca/ConfirmarIdentidade";
import { createClient } from "@/lib/supabase/client";

/** Janela "confirme que é você" para ações em dinheiro: `pedir(acao)` abre a janela e repete a ação depois do código. */
export function useConfirmar() {
  const [aberta, setAberta] = useState<{ porApp: boolean; email: string; seguir: () => void } | null>(null);
  const pedir = useCallback(async (seguir: () => void) => {
    const { data } = await createClient().auth.getUser();
    if (!data.user) return;
    setAberta({ porApp: Boolean(data.user.factors?.some((f) => f.status === "verified")), email: data.user.email ?? "", seguir });
  }, []);
  const fechar = useCallback(() => setAberta(null), []);
  const janela = aberta && (
    <ConfirmarIdentidade
      porApp={aberta.porApp}
      email={aberta.email}
      fechar={fechar}
      pronto={() => {
        setAberta(null);
        aberta.seguir();
      }}
    />
  );
  return { pedir, janela };
}

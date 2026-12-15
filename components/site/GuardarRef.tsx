"use client";

import { useEffect } from "react";
import { COOKIE_REF, COOKIE_REF_DIAS, codigoValido } from "@/lib/afiliados";

/** Link de afiliado (/?ref=codigo em qualquer página do site): guarda o código no navegador e conta a visita. */
export default function GuardarRef() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref")?.toLowerCase();
    if (!codigoValido(ref)) return;
    document.cookie = `${COOKIE_REF}=${ref}; path=/; max-age=${COOKIE_REF_DIAS * 86400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
    void fetch("/api/afiliado-clique", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: ref }), keepalive: true }).catch(() => {});
  }, []);
  return null;
}

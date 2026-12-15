"use client";

import { useEffect } from "react";
import { COOKIE_REF } from "@/lib/afiliados";

/** Primeira entrada depois de criar a conta por um link de afiliado: liga a conta a quem indicou e apaga o cookie. */
export default function LigarAfiliado() {
  useEffect(() => {
    if (!document.cookie.includes(`${COOKIE_REF}=`)) return;
    fetch("/api/afiliados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "ligar" }) })
      .then((r) => {
        if (r.ok) document.cookie = `${COOKIE_REF}=; path=/; max-age=0`;
      })
      .catch(() => {});
  }, []);
  return null;
}

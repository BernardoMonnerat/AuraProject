"use client";

import { useEffect } from "react";

/** Link de indicação (/studio?ind=codigo): guarda o código por 14 dias para valer quando a pessoa criar a conta. */
export default function GuardarIndicacao() {
  useEffect(() => {
    const ind = new URLSearchParams(window.location.search).get("ind")?.toLowerCase();
    if (ind && /^[a-z0-9]{6,12}$/.test(ind)) document.cookie = `aura_ind=${ind}; path=/; max-age=${14 * 86400}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  }, []);
  return null;
}

import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { MODO_WEB, noApp } from "../api";

/** De onde veio este Órbita (no Windows, do instalador ou da loja da Microsoft) e se
 *  os dados do outro foram trazidos agora. */
export interface Instalacao {
  loja: boolean;
  dados: "nada" | "veio" | "falhou";
}

const FORA_DA_LOJA: Instalacao = { loja: false, dados: "nada" };

let pedido: Promise<Instalacao> | null = null;

export function instalacao(): Promise<Instalacao> {
  pedido ??= noApp ? invoke<Instalacao>("instalacao").catch(() => FORA_DA_LOJA) : Promise.resolve(simulada());
  return pedido;
}

/** Na simulação, `?loja=1` (ou `?loja=veio`, `?loja=falhou`) finge o Órbita da loja. */
function simulada(): Instalacao {
  const l = MODO_WEB ? null : new URLSearchParams(globalThis.location?.search ?? "").get("loja");
  return l ? { loja: true, dados: l === "veio" || l === "falhou" ? l : "nada" } : FORA_DA_LOJA;
}

export function useInstalacao(): Instalacao {
  const [i, setI] = useState(FORA_DA_LOJA);
  useEffect(() => {
    let vivo = true;
    void instalacao().then((x) => vivo && setI(x));
    return () => { vivo = false; };
  }, []);
  return i;
}

export type RecadoDaLoja = "veio" | "falhou" | "atualizou";

const RECADO = "orbita-loja-recado";
const VISTA = "orbita-loja-versao";

/** O que contar ao abrir o Órbita da loja. Os dados que vieram do outro têm preferência; depois,
 *  a versão que a loja trocou sem perguntar. Na primeira vez que abre, não há o que contar. */
export function recadoDaLoja(i: Instalacao, versao: string, memoria: Pick<Storage, "getItem" | "setItem">): RecadoDaLoja | null {
  if (!i.loja) return null;
  if (i.dados !== "nada") memoria.setItem(RECADO, i.dados);
  const vista = memoria.getItem(VISTA);
  if (!vista) memoria.setItem(VISTA, versao);
  const dados = memoria.getItem(RECADO);
  if (dados === "veio" || dados === "falhou") return dados;
  return vista && vista !== versao ? "atualizou" : null;
}

/** A pessoa leu: o recado não volta. */
export function lido(recado: RecadoDaLoja, versao: string, memoria: Pick<Storage, "setItem" | "removeItem">): void {
  if (recado === "atualizou") memoria.setItem(VISTA, versao);
  else memoria.removeItem(RECADO);
}

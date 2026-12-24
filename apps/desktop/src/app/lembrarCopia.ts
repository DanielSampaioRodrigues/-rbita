// Quando oferecer uma cópia de segurança. Um convite por mês, no Hoje, e só para quem não tem
// nenhuma outra proteção (backup automático numa pasta ou conta ligada).
import { useEffect, useState } from "react";
import { api } from "../api";
import { usePreferencias } from "../estado";
import { useSincronia } from "../sincronia/ProvedorSincronia";

const DIA = 86_400_000;
export const DIAS_ENTRE_COPIAS = 30;

/** Passou da hora? `ultima` é a última cópia feita; `adiada`, o último "Agora não" (ou o primeiro dia de uso). */
export function horaDaCopia(ultima: number | null, adiada: number | null, agora = Date.now()): boolean {
  return agora - Math.max(ultima ?? 0, adiada ?? 0) >= DIAS_ENTRE_COPIAS * DIA;
}
/** Há quantos dias foi a última cópia, ou null se nunca. */
export const diasDaCopia = (ultima: number | null, agora = Date.now()) => (ultima ? Math.floor((agora - ultima) / DIA) : null);

/** Ainda no dia em que o Órbita foi aberto pela primeira vez: o Hoje fica limpo, sem convite nenhum. */
export const primeiroDia = (p: { recuperacaoPendente: boolean; copiaAdiada: number | null }, agora = new Date()) =>
  p.recuperacaoPendente && p.copiaAdiada !== null && new Date(p.copiaAdiada).toDateString() === agora.toDateString();

export function useLembrarCopia(): { lembrar: boolean; dias: number | null } {
  const { prefs } = usePreferencias();
  const { ligada } = useSincronia();
  const [outra, setOutra] = useState(true); // até saber, não convida
  useEffect(() => {
    let vivo = true;
    void Promise.all([api.situacaoBackup().catch(() => null), api.nuvemSituacao().catch(() => null)]).then(([b, n]) => { if (vivo) setOutra(!!b?.pasta || !!n); });
    return () => { vivo = false; };
  }, []);
  return { lembrar: prefs.lembrarCopia && !prefs.recuperacaoPendente && !ligada && !outra && horaDaCopia(prefs.ultimaCopia, prefs.copiaAdiada), dias: diasDaCopia(prefs.ultimaCopia) };
}

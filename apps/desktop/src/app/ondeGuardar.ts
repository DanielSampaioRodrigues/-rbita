import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { usePreferencias } from "../estado";
import { semAcento } from "../fichas";
import { lugaresVisiveis, palpite, type LugarDeGuardar } from "./lugares";

/** Onde este texto provavelmente mora e os outros lugares, na ordem em que aparecem (campo do alto e janela de anotar). */
export function useOndeGuardar(texto: string, ligado: boolean): { sugerido: LugarDeGuardar; emOrdem: LugarDeGuardar[]; visiveis: LugarDeGuardar[] } {
  const { prefs } = usePreferencias();
  const [comprados, setComprados] = useState<string[]>([]);
  const [feitos, setFeitos] = useState<string[]>([]);
  useEffect(() => {
    if (!ligado) return;
    api.listarFichas("compra").then((l) => setComprados(l.map((c) => semAcento(c.titulo))), () => {});
    api.listarFichas("fazer").then((l) => setFeitos(l.map((f) => semAcento(f.titulo))), () => {});
  }, [ligado]);
  const ocultos = prefs.menu.ocultos;
  return useMemo(() => {
    const onde = lugaresVisiveis(ocultos);
    const p = palpite(texto, new Date(), comprados, feitos);
    const sugerido = onde.includes(p) ? p : "ideias";
    return { sugerido, visiveis: onde, emOrdem: [sugerido, ...onde.filter((l) => l !== sugerido)] };
  }, [texto, comprados, feitos, ocultos]);
}

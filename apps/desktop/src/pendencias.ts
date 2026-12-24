// O que a pessoa acabou de escrever e ainda espera um instante para ser gravado (as telas juntam
// mudanças seguidas numa gravação só). Aqui fica a lista de quem tem algo esperando, para gravar
// tudo na hora quando o Órbita vai sair da frente: fechar, trocar de aba ou de aplicativo, bloquear,
// passar a vez a outra aba. O mouse saindo da página conta também: é o caminho até o X da janela.
import { useEffect, useRef } from "react";

type Guardar = () => unknown;
const lista = new Set<Guardar>();

/** Põe na lista algo que sabe gravar o que estiver esperando (e não faz nada se não houver). */
export function registrarPendencia(f: Guardar): () => void {
  lista.add(f);
  return () => void lista.delete(f);
}

/** Grava agora tudo o que estiver esperando. */
export async function guardarPendencias(): Promise<void> {
  const chamar = () => [...lista].map(async (f) => f());
  // Duas voltas: o texto da página entrega para o caderno, e o caderno grava.
  await Promise.allSettled([...chamar(), ...chamar()]);
}

/** Numa tela: grava o que faltava ao sair dela e quando o Órbita vai sair da frente. */
export function useGuardarAoSair(f: Guardar): void {
  const atual = useRef(f);
  atual.current = f;
  useEffect(() => {
    const tirar = registrarPendencia(() => atual.current());
    return () => { tirar(); void atual.current(); };
  }, []);
}

if (typeof window !== "undefined") {
  const guardar = () => void guardarPendencias();
  window.addEventListener("pagehide", guardar);
  window.addEventListener("blur", guardar);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") guardar(); });
  document.documentElement.addEventListener("mouseleave", guardar);
}

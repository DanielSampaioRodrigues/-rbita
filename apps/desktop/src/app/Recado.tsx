import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

/** Recado curto no rodapé ("Guardado em Ideias."), lido por leitores de tela. Sem animação. */
const Contexto = createContext<(texto: string) => void>(() => {});

const EVENTO = "orbita:recado";
/** O mesmo recado, para quem não é uma tela (o editor de texto, por exemplo). */
export const mostrarRecado = (texto: string) => void window.dispatchEvent(new CustomEvent(EVENTO, { detail: texto }));

/** Quanto tempo o recado fica: o bastante para ler com calma, e mais se o texto for maior. */
export const tempoDoRecado = (texto: string) => Math.max(5000, 3000 + texto.length * 80);

export function ProvedorRecado({ children }: { children: ReactNode }) {
  const [recado, setRecado] = useState<{ texto: string; vez: number } | null>(null);
  const mostrar = useCallback((texto: string) => setRecado({ texto, vez: Date.now() }), []);

  useEffect(() => {
    const ouvir = (e: Event) => mostrar((e as CustomEvent<string>).detail);
    window.addEventListener(EVENTO, ouvir);
    return () => window.removeEventListener(EVENTO, ouvir);
  }, [mostrar]);

  useEffect(() => {
    if (!recado) return;
    const tempo = setTimeout(() => setRecado(null), tempoDoRecado(recado.texto));
    return () => clearTimeout(tempo);
  }, [recado]);

  return (
    <Contexto.Provider value={mostrar}>
      {children}
      <div className="recado-area" role="status" aria-live="polite">
        {recado && <p className="recado" key={recado.vez} onClick={() => setRecado(null)}>{recado.texto}</p>}
      </div>
    </Contexto.Provider>
  );
}

export const useRecado = () => useContext(Contexto);

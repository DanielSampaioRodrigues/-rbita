import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { MolduraAcesso } from "../acesso/Moldura";
import { textos } from "../textos/pt-BR";
import { useVez, usarNestaAba } from "./umaAba";

const t = textos.umaAba;

/** Só mostra o Órbita na aba que está com a vez (ver umaAba.ts). */
export function PortaoDeAba({ children }: { children: ReactNode }) {
  const vez = useVez();
  if (vez === "minha") return children;
  if (vez === "conferindo") return null;
  return (
    <MolduraAcesso>
      <h1>{t.titulo}</h1>
      <p>{vez === "cedida" ? t.cedida : t.texto}</p>
      <Button className="botao principal grande" autoFocus onPress={usarNestaAba}>{t.usar}</Button>
    </MolduraAcesso>
  );
}

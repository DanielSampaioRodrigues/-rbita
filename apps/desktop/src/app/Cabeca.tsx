import type { ReactNode } from "react";

/** O alto de uma tela: o título de um lado e as ações principais do outro. A explicação só aparece para quem liga as explicações. */
export function Cabeca({ titulo, intro, children }: { titulo: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <header className="cabeca">
      <div>
        <h1>{titulo}</h1>
        {intro && <p className="pagina-intro">{intro}</p>}
      </div>
      {children && <div className="cabeca-acoes">{children}</div>}
    </header>
  );
}

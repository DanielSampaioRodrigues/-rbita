import { useRef, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { textos } from "../textos/pt-BR";

const t = textos.comum;
const PASSO = 80;

/** Os itens de uma lista comprida, aos poucos: milhares de uma vez travam o celular. Vai dentro do <ul>;
 *  no fim, uma linha diz quantos faltam e mostra mais. `item` devolve um <li> com `key`. */
export function AosPoucos<T>({ itens, item, passo = PASSO }: { itens: T[]; item: (i: T) => ReactNode; passo?: number }) {
  const [ate, setAte] = useState(passo);
  const fim = useRef<HTMLLIElement>(null);
  const faltam = itens.length - ate;
  const mais = () => {
    const lista = fim.current?.parentElement;
    setAte(ate + passo);
    // O foco vai para o primeiro item que apareceu, e não some com o botão.
    requestAnimationFrame(() => lista?.children[ate]?.querySelector<HTMLElement>("button, a, [tabindex]")?.focus());
  };
  return (
    <>
      {(faltam > 0 ? itens.slice(0, ate) : itens).map(item)}
      {faltam > 0 && (
        <li ref={fim} className="mostrar-mais">
          <Button className="botao" onPress={mais}>{t.mostrarMais(Math.min(passo, faltam))}</Button>
          <span className="texto-suave pequeno">{t.faltam(faltam)}</span>
        </li>
      )}
    </>
  );
}

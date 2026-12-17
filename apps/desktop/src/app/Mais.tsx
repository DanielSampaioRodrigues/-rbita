import { useState } from "react";
import { Button } from "react-aria-components";
import { Interruptor } from "../componentes/Interruptor";
import { usePreferencias } from "../estado";
import { ChevronRight, Keyboard, Lock, Moon } from "../icones";
import { MAXIMO_BARRA, SECOES_JUNTAS, type SecaoMenu } from "../preferencias";
import { textos } from "../textos/pt-BR";
import { useRecado } from "./Recado";
import { Astro, GRUPOS_DE_ESPACOS, type Secao } from "./secoes";

const t = textos.mais;

interface Props {
  aoIr: (secao: Secao) => void;
  /** Abre o céu em 3D. Ausente quando o aparelho não desenha 3D. */
  aoCeu?: () => void;
  aoVerAtalhos: () => void;
  aoBloquear: () => void;
}

/**
 * "Mais": todos os espaços do Órbita, em grupos. Daqui a pessoa abre qualquer um, põe na barra
 * os que usa mais e esconde os que não usa (esconder não apaga nada).
 */
export function Mais({ aoIr, aoCeu, aoVerAtalhos, aoBloquear }: Props) {
  const { prefs, mudar } = usePreferencias();
  const recado = useRecado();
  const [arrumando, setArrumando] = useState(false);
  const { ocultos } = prefs.menu;
  const escondidos = ocultos.filter((s) => !SECOES_JUNTAS[s]);

  const alternarBarra = (s: SecaoMenu) => {
    if (prefs.barra.includes(s)) return mudar({ barra: prefs.barra.filter((x) => x !== s) });
    if (prefs.barra.length >= MAXIMO_BARRA) return recado(t.barraCheia(MAXIMO_BARRA));
    mudar({ barra: [...prefs.barra, s] });
  };
  const esconder = (s: SecaoMenu) => mudar({ menu: { ...prefs.menu, ocultos: [...ocultos, s] }, barra: prefs.barra.filter((x) => x !== s) });
  const mostrar = (s: SecaoMenu) => mudar({ menu: { ...prefs.menu, ocultos: ocultos.filter((x) => x !== s) } });

  const linha = (s: Secao) => {
    const nome = textos.secoes[s];
    const naBarra = prefs.barra.includes(s);
    const det = (t.det as Partial<Record<Secao, string>>)[s];
    return (
      <div key={s} className="linha dupla">
        <Button className="abre" onPress={() => aoIr(s)}>
          <Astro secao={s} />
          <span className="linha-txt">{nome}{det && <small>{det}</small>}</span>
        </Button>
        {arrumando
          ? <Button className="fixar" onPress={() => esconder(s)} aria-label={t.esconderNome(nome)}>{t.esconder}</Button>
          : <Button className="fixar" onPress={() => alternarBarra(s)} aria-pressed={naBarra} aria-label={naBarra ? t.tirarNome(nome) : t.porNome(nome)}>{naBarra ? t.naBarra : t.porNaBarra}</Button>}
      </div>
    );
  };

  return (
    <div className="pagina pagina-mais">
      <header className="cabeca">
        <div>
          <h1>{t.titulo}</h1>
          <p className="pagina-intro sempre">{arrumando ? t.introArrumando : t.intro}</p>
        </div>
        <Button className={arrumando ? "botao principal" : "botao"} onPress={() => setArrumando((v) => !v)}>{arrumando ? t.pronto : t.arrumar}</Button>
      </header>

      {GRUPOS_DE_ESPACOS.map((g) => {
        const visiveis = g.secoes.filter((s) => !ocultos.includes(s));
        if (!visiveis.length) return null;
        return (
          <section key={g.id} className="bloco" aria-labelledby={`mais-${g.id}`}>
            <h2 id={`mais-${g.id}`}>{t.grupos[g.id]}</h2>
            <div className="sistema">{visiveis.map(linha)}</div>
          </section>
        );
      })}

      {(arrumando || escondidos.length > 0) && (
        <section className="bloco" aria-labelledby="mais-escondidos">
          <h2 id="mais-escondidos">{t.escondidos}</h2>
          <p className="texto-suave pequeno">{escondidos.length ? t.escondidosTexto : t.escondidosVazio}</p>
          <div className="sistema">
            {escondidos.map((s) => (
              <div key={s} className="linha dupla">
                <span className="abre parada"><Astro secao={s} /><span className="linha-txt">{textos.secoes[s]}</span></span>
                <Button className="fixar" onPress={() => mostrar(s)} aria-label={t.mostrarNome(textos.secoes[s])}>{t.mostrar}</Button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bloco" aria-labelledby="mais-app">
        <h2 id="mais-app">{t.grupos.app}</h2>
        <div className="sistema">
          {(["aparencia", "ajustes"] as const).map((s) => (
            <div key={s} className="linha dupla">
              <Button className="abre" onPress={() => aoIr(s)}>
                <Astro secao={s} />
                <span className="linha-txt">{textos.secoes[s]}<small>{t.det[s]}</small></span>
                <ChevronRight aria-hidden="true" size="1.1em" className="linha-seta" />
              </Button>
            </div>
          ))}
          {aoCeu && (
            <div className="linha dupla">
              <Button className="abre" onPress={aoCeu}>
                <Astro icone={Moon} cor="var(--c-ceu)" />
                <span className="linha-txt">{t.ceu}<small>{t.ceuDet}</small></span>
                <ChevronRight aria-hidden="true" size="1.1em" className="linha-seta" />
              </Button>
            </div>
          )}
          <div className="linha dupla">
            <Button className="abre" onPress={aoVerAtalhos}>
              <Astro icone={Keyboard} />
              <span className="linha-txt">{t.atalhos}<small>F1</small></span>
            </Button>
          </div>
          <div className="linha dupla">
            <Button className="abre" onPress={aoBloquear}>
              <Astro icone={Lock} />
              <span className="linha-txt">{t.bloquear}</span>
            </Button>
          </div>
        </div>
        <div className="mais-pe">
          <Interruptor rotulo={textos.moldura.baixoEstimulo} ligado={prefs.baixoEstimulo} aoMudar={(ligado) => mudar({ baixoEstimulo: ligado })} />
          <p className="texto-suave pequeno">{textos.app.versao(__VERSAO__)}</p>
        </div>
      </section>
    </div>
  );
}

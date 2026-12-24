import { useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { horaTexto, horaDecimal } from "../hoje/anel";
import { chaveDia, dataCurta, expandir, inicioDoDia, somarDias } from "../agenda/datas";
import { api } from "../api";
import { Interruptor } from "../componentes/Interruptor";
import { useMudancas } from "../dados";
import { usePreferencias } from "../estado";
import { Ajuda, ArrowDown, ArrowUp, Keyboard, Lock } from "../icones";
import { MAXIMO_BARRA, SECOES_JUNTAS, type SecaoMenu } from "../preferencias";
import { oQueVem, type DadosVem } from "../pets/contas";
import { proximoNaSaude, type DadosExame, type DadosVacina } from "../saude/listaExames";
import { textos } from "../textos/pt-BR";
import { useRecado } from "./Recado";
import { Astro, GRUPOS_DE_ESPACOS, type Secao } from "./secoes";

const t = textos.mais;

interface Props {
  aoIr: (secao: Secao) => void;
  aoVerAtalhos: () => void;
  aoBloquear: () => void;
  aoAjuda: () => void;
}

/** Uma linha curta embaixo de alguns espaços, com o que há neles agora (nada de contar o que falta fazer). */
function useDetalhes(): Partial<Record<Secao, string>> {
  const mudancas = useMudancas();
  const [det, setDet] = useState<Partial<Record<Secao, string>>>({});
  useEffect(() => {
    let vivo = true;
    const por = (s: Secao, texto: string | undefined) => { if (vivo) setDet((d) => ({ ...d, [s]: texto })); };
    const agora = new Date(), de = inicioDoDia(agora), ate = somarDias(de, 1);
    api.listarEventos(de.getTime(), ate.getTime()).then((es) => {
      const vem = expandir(es, de, ate).filter((o) => !o.evento.diaInteiro && o.inicio > agora).sort((a, b) => a.inicio.getTime() - b.inicio.getTime())[0];
      por("agenda", vem && t.detalhes.agenda(vem.evento.titulo, horaTexto(horaDecimal(vem.inicio))));
    }, () => {});
    api.listarProjetos().then((ps) => { const n = ps.filter((p) => p.estado === "ativo").length; por("projetos", n ? t.detalhes.projetos(n) : undefined); }, () => {});
    api.listarFichas("compra").then((cs) => { const n = cs.filter((c) => c.estado === "pegar").length; por("compras", n ? textos.compras.quantas(n) : undefined); }, () => {});
    const hoje = chaveDia(agora);
    Promise.all([api.listarFichas<DadosExame>("exame"), api.listarFichas<DadosVacina>("vacina")]).then(([es, vs]) => {
      const x = proximoNaSaude(es, vs, hoje);
      por("saude", x ? t.detalhes.saude(x.tipo, dataCurta(x.ficha.dados.data, hoje)) : undefined);
    }, () => {});
    api.listarFichas<DadosVem>("pet_vem").then((vs) => {
      const x = oQueVem(vs, null).find((v) => v.dados.repete !== "diaria" && v.dados.data >= hoje);
      por("pets", x ? t.detalhes.pets(x.titulo, dataCurta(x.dados.data, hoje)) : undefined);
    }, () => {});
    return () => { vivo = false; };
  }, [mudancas]);
  return det;
}

/**
 * "Tudo": todos os espaços do Órbita, em grupos. Em "Arrumar", a pessoa põe na barra os que usa
 * mais e esconde os que não usa (esconder não apaga nada).
 */
export function Mais({ aoIr, aoVerAtalhos, aoBloquear, aoAjuda }: Props) {
  const { prefs, mudar } = usePreferencias();
  const recado = useRecado();
  const detalhes = useDetalhes();
  const [arrumando, setArrumando] = useState(false);
  const [ditoOrdem, setDitoOrdem] = useState("");
  const { ocultos } = prefs.menu;
  const escondidos = ocultos.filter((s) => !SECOES_JUNTAS[s]);

  const alternarBarra = (s: SecaoMenu) => {
    if (prefs.barra.includes(s)) return mudar({ barra: prefs.barra.filter((x) => x !== s) });
    if (prefs.barra.length >= MAXIMO_BARRA) return recado(t.barraCheia(MAXIMO_BARRA));
    mudar({ barra: [...prefs.barra, s] });
  };
  const mover = (s: SecaoMenu, passo: -1 | 1) => {
    const barra = [...prefs.barra], de = barra.indexOf(s), para = de + passo;
    if (de < 0 || para < 0 || para >= barra.length) return;
    [barra[de], barra[para]] = [barra[para], barra[de]];
    mudar({ barra });
    setDitoOrdem(t.foiPara(textos.secoes[s], para + 1));
  };
  const esconder = (s: SecaoMenu) => mudar({ menu: { ...prefs.menu, ocultos: [...ocultos, s] }, barra: prefs.barra.filter((x) => x !== s) });
  const mostrar = (s: SecaoMenu) => mudar({ menu: { ...prefs.menu, ocultos: ocultos.filter((x) => x !== s) } });

  const lugar = (s: Secao) => (
    <Button key={s} className="tudo-lugar" onPress={() => aoIr(s)}>
      <Astro secao={s} />
      <span className="linha-txt"><span className="linha-nome">{textos.secoes[s]}</span>{detalhes[s] && <small>{detalhes[s]}</small>}</span>
    </Button>
  );
  const linhaDeArrumar = (s: Secao) => {
    const nome = textos.secoes[s], naBarra = prefs.barra.includes(s);
    return (
      <div key={s} className="linha">
        <Astro secao={s} />
        <span className="linha-txt">{nome}</span>
        <Button className="escolha" onPress={() => alternarBarra(s)} aria-pressed={naBarra} aria-label={`${naBarra ? t.naBarra : t.porNaBarra}: ${nome}`}>{naBarra ? t.naBarra : t.porNaBarra}</Button>
        <Button className="texto-botao" onPress={() => esconder(s)} aria-label={t.esconderNome(nome)}>{t.esconder}</Button>
      </div>
    );
  };

  return (
    <div className="pagina pagina-tudo com-manchas">
      <header className="cabeca">
        <div>
          <h1>{t.titulo}</h1>
          {arrumando && <p className="texto-suave">{t.introArrumando}</p>}
        </div>
        {arrumando
          ? <Button className="botao principal" onPress={() => setArrumando(false)}>{t.pronto}</Button>
          : <Button className="texto-botao" onPress={() => setArrumando(true)}>{t.arrumar}</Button>}
      </header>

      {arrumando && prefs.barra.length > 1 && (
        <section className="bloco" aria-labelledby="tudo-ordem">
          <h2 id="tudo-ordem">{t.ordem}</h2>
          <p className="texto-suave pequeno">{t.ordemAjuda}</p>
          <ol className="tudo-arruma tudo-ordem">
            {prefs.barra.map((s, i) => (
              <li key={s} className="linha">
                <Astro secao={s} />
                <span className="linha-txt">{textos.secoes[s]}</span>
                <Button className="botao-icone" onPress={() => mover(s, -1)} isDisabled={i === 0} aria-label={t.subir(textos.secoes[s])}><ArrowUp aria-hidden="true" size="1.15em" /></Button>
                <Button className="botao-icone" onPress={() => mover(s, 1)} isDisabled={i === prefs.barra.length - 1} aria-label={t.descer(textos.secoes[s])}><ArrowDown aria-hidden="true" size="1.15em" /></Button>
              </li>
            ))}
          </ol>
          <p className="visualmente-oculto" role="status">{ditoOrdem}</p>
        </section>
      )}

      {GRUPOS_DE_ESPACOS.map((g) => {
        const visiveis = g.secoes.filter((s) => !ocultos.includes(s));
        if (!visiveis.length) return null;
        return (
          <section key={g.id} className="bloco" aria-labelledby={`tudo-${g.id}`}>
            <h2 id={`tudo-${g.id}`}>{t.grupos[g.id]}</h2>
            <div className={arrumando ? "tudo-arruma" : "tudo-grade"}>{visiveis.map(arrumando ? linhaDeArrumar : lugar)}</div>
          </section>
        );
      })}

      {arrumando && (
        <section className="bloco" aria-labelledby="tudo-escondidos">
          <h2 id="tudo-escondidos">{t.escondidos}</h2>
          {escondidos.length === 0 && <p className="texto-suave">{t.escondidosVazio}</p>}
          <div className="tudo-arruma">
            {escondidos.map((s) => (
              <div key={s} className="linha">
                <Astro secao={s} />
                <span className="linha-txt">{textos.secoes[s]}</span>
                <Button className="escolha" onPress={() => mostrar(s)} aria-label={t.mostrarNome(textos.secoes[s])}>{t.mostrar}</Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {!arrumando && (
        <section className="bloco" aria-labelledby="tudo-app">
          <h2 id="tudo-app">{t.grupos.app}</h2>
          <div className="tudo-grade">
            {(["aparencia", "ajustes"] as const).map(lugar)}
            <Button className="tudo-lugar" onPress={aoAjuda}><Astro icone={Ajuda} /><span className="linha-txt"><span className="linha-nome">{t.ajuda}</span></span></Button>
            <Button className="tudo-lugar" onPress={aoVerAtalhos}><Astro icone={Keyboard} /><span className="linha-txt"><span className="linha-nome">{t.atalhos}</span></span></Button>
            <Button className="tudo-lugar" onPress={aoBloquear}><Astro icone={Lock} /><span className="linha-txt"><span className="linha-nome">{t.bloquear}</span></span></Button>
          </div>
          <div className="mais-pe">
            <Interruptor rotulo={textos.moldura.baixoEstimulo} ligado={prefs.baixoEstimulo} aoMudar={(ligado) => mudar({ baixoEstimulo: ligado })} />
            <p className="texto-suave pequeno">{textos.app.versao(__VERSAO__)}</p>
          </div>
        </section>
      )}
    </div>
  );
}

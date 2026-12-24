import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { api } from "../api";
import { avisarMudanca } from "../dados";
import { usePreferencias } from "../estado";
import { semAcento } from "../fichas";
import { Mic } from "../icones";
import { textos } from "../textos/pt-BR";
import { pedirAchado } from "../caderno/achar";
import { pedirAbrir } from "./abrirDepois";
import { certeiros, useCoisas, useLugares, type Coisa } from "./coisas";
import { guardarEm, lugaresVisiveis, palpite, type LugarDeGuardar } from "./lugares";
import { useRecado } from "./Recado";
import { Astro, Nanquim } from "./secoes";

const tm = textos.moldura;
const t = textos.guardar;

/**
 * O campo do alto: serve para anotar e para procurar. Embaixo dele aparece onde o texto vai
 * ser guardado (Enter guarda no lugar marcado) e o que já existe com esse nome.
 */
export function CampoUnico({ aoAbrir, aoCapturar }: { aoAbrir: (c: Coisa) => void; aoCapturar: () => void }) {
  const { prefs } = usePreferencias();
  const recado = useRecado();
  const caixa = useRef<HTMLFormElement>(null);
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [comprados, setComprados] = useState<string[]>([]);
  const escrito = texto.trim();
  const mostra = aberto && !!escrito;

  const espacos = useLugares();
  const coisas = useCoisas(mostra);
  useEffect(() => {
    if (!mostra) return;
    api.listarFichas("compra").then((l) => setComprados(l.map((c) => semAcento(c.titulo))), () => {});
  }, [mostra]);
  // Tocar fora fecha, sem perder o que foi escrito.
  useEffect(() => {
    if (!mostra) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    window.addEventListener("pointerdown", fora);
    return () => window.removeEventListener("pointerdown", fora);
  }, [mostra]);

  // Dentro dos cadernos: no máximo dois, e só com três letras ou mais.
  const [dentro, setDentro] = useState<Coisa[]>([]);
  const comCaderno = espacos.some((e) => e.secao === "caderno");
  useEffect(() => {
    if (!mostra || !comCaderno || escrito.length < 3) { setDentro([]); return; }
    let vivo = true;
    const id = setTimeout(() => void api.procurarNoCaderno(escrito, "", 2).then((l) => {
      if (vivo) setDentro(l.map((a) => ({
        id: `d${a.paginaId}${a.aulaId}`, nome: `${a.antes.slice(-24)}${a.achado}${a.depois.slice(0, 40)}`, tipo: textos.caderno.procurar.noCaderno(a.cadernoNome, a.modo === "caderno" ? a.numero : 0), secao: "caderno",
        antes: () => { pedirAchado(a); pedirAbrir("caderno", a.cadernoId); },
      })));
    }, () => {}), 250);
    return () => { vivo = false; clearTimeout(id); };
  }, [mostra, comCaderno, escrito]);
  const pelosNomes = useMemo(() => [...certeiros(espacos, escrito, 2), ...certeiros(coisas, escrito, 3)], [espacos, coisas, escrito]);
  const achados = [...pelosNomes, ...dentro];
  // O nome inteiro de algo que existe: Enter abre em vez de guardar.
  const igual = pelosNomes.find((a) => semAcento(a.nome) === semAcento(escrito));
  const onde = lugaresVisiveis(prefs.menu.ocultos);
  const sugerido = useMemo(() => {
    const p = palpite(escrito, new Date(), comprados);
    return onde.includes(p) ? p : "ideias";
  }, [escrito, comprados, onde]);
  const emOrdem: LugarDeGuardar[] = [sugerido, ...onde.filter((l) => l !== sugerido)];

  const limpar = () => { setTexto(""); setAberto(false); };
  const abrir = (c: Coisa) => { limpar(); aoAbrir(c); };
  const guardar = async (lugar: LugarDeGuardar) => {
    if (!escrito) return;
    try { const frase = await guardarEm(lugar, escrito); limpar(); avisarMudanca(); recado(frase); }
    catch (x) { recado(x instanceof Error ? x.message : String(x)); }
  };

  return (
    <form ref={caixa} className="anotar" onSubmit={(e) => { e.preventDefault(); if (igual) abrir(igual); else void guardar(sugerido); }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setAberto(false); }}
      onKeyDown={(e) => { if (e.key === "Escape" && mostra) { e.stopPropagation(); setAberto(false); } }}>
      <input className="anotar-campo" value={texto} onChange={(e) => { setTexto(e.target.value); setAberto(true); }} onFocus={() => setAberto(true)}
        placeholder={tm.anotar} aria-label={tm.anotarRotulo} aria-expanded={mostra} aria-controls="campo-destinos" autoComplete="off" />
      {escrito
        ? <Button className="botao-icone" type="submit" aria-label={igual ? `${t.abrir} ${igual.nome}` : `${t.em} ${textos.secoes[sugerido]}`}><span className="astro" aria-hidden="true"><Nanquim desenho="seta" /></span></Button>
        : <Button className="botao-icone" onPress={aoCapturar} aria-label={tm.capturaCompleta}><Mic aria-hidden="true" size="1.2em" strokeWidth={1.75} /></Button>}
      {mostra && (
        <div className="destinos" id="campo-destinos">
          {achados.length > 0 && (
            <ul className="destinos-achados" aria-label={t.abrir}>
              {achados.map((a) => (
                <li key={a.id}>
                  <button type="button" className={`destino-achado${a === igual ? " sug" : ""}`} onClick={() => abrir(a)}>
                    <Astro secao={a.secao} /><span className="quebra">{a.nome}</span><small>{a.tipo}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="destinos-guardar" role="group" aria-label={t.em}>
            <span className="texto-suave">{t.em}</span>
            {emOrdem.map((l) => <button key={l} type="button" className={`escolha${l === sugerido && !igual ? " sug" : ""}`} onClick={() => void guardar(l)}>{textos.secoes[l]}</button>)}
          </div>
        </div>
      )}
    </form>
  );
}

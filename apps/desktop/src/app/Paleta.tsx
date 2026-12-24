// Buscar ou fazer algo (Ctrl + K): uma caixa só para ir a qualquer espaço, achar uma ideia,
// um projeto, um caderno ou um livro pelo nome, e guardar uma ideia na hora.
import { useEffect, useState } from "react";
import { api } from "../api";
import { Janela } from "../componentes/Janela";
import { avisarMudanca } from "../dados";
import { textos } from "../textos/pt-BR";
import { doApp, filtrar, useCoisas, useLugares, type Coisa } from "./coisas";
import { ICONES } from "./secoes";
import { useRecado } from "./Recado";

const t = textos.paleta;

export function Paleta({ aberta, aoFechar, aoAbrir }: { aberta: boolean; aoFechar: () => void; aoAbrir: (c: Coisa) => void }) {
  const recado = useRecado();
  const [busca, setBusca] = useState("");
  const coisas = useCoisas(aberta), lugares = useLugares();
  useEffect(() => { if (aberta) setBusca(""); }, [aberta]);

  const achados = busca.trim() ? [...filtrar(lugares, busca, 6), ...doApp(busca), ...filtrar(coisas, busca, 10)] : lugares;
  const escolher = (i: Coisa) => { aoFechar(); aoAbrir(i); };
  const guardar = async () => {
    const v = busca.trim();
    if (!v) return;
    try { await api.criarIdeia(v); avisarMudanca(); recado(t.guardada); aoFechar(); } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <Janela titulo={t.titulo} aberta={aberta} aoFechar={aoFechar}>
      <form className="paleta" onSubmit={(e) => { e.preventDefault(); if (achados[0]) escolher(achados[0]); else void guardar(); }}>
        <input className="entrada-texto sozinha paleta-campo" autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t.campo} aria-label={t.titulo} autoComplete="off" />
        <ul className="paleta-lista">
          {achados.map((i) => {
            const Icone = i.icone ?? ICONES[i.secao];
            return (
              <li key={i.id}>
                <button type="button" className="paleta-item" onClick={() => escolher(i)}>
                  <Icone aria-hidden="true" size="1.1em" strokeWidth={1.75} />
                  <span className="paleta-nome">{i.nome}</span>
                  <small>{i.tipo}</small>
                </button>
              </li>
            );
          })}
          {busca.trim() && (
            <li><button type="button" className="paleta-item" onClick={() => void guardar()}><span className="paleta-nome">{t.guardar(busca.trim().length > 40 ? `${busca.trim().slice(0, 39)}…` : busca.trim())}</span><small>{t.tipos.ideia}</small></button></li>
          )}
        </ul>
        <p className="campo-ajuda">{t.ajuda}</p>
      </form>
    </Janela>
  );
}

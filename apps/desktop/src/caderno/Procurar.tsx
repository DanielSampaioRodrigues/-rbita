// Procurar dentro dos cadernos: o campo e a lista do que foi achado. Na estante, procura em
// todos; com um caderno aberto, só nele.
import { useEffect, useRef, useState } from "react";
import { api, type AchadoCaderno, type Caderno } from "../api";
import { Nanquim } from "../app/secoes";
import { semAcento } from "../fichas";
import { textos } from "../textos/pt-BR";

const t = textos.caderno.procurar;

export function ProcurarNosCadernos({ cadernoId, cadernos, aoIr, aoAbrir, focar = true }: {
  /** Só neste caderno. Sem ele, em todos (e também pelo nome, com `cadernos`). */
  cadernoId?: string;
  cadernos?: Caderno[];
  aoIr: (a: AchadoCaderno) => void;
  aoAbrir?: (c: Caderno) => void;
  focar?: boolean;
}) {
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<{ de: string; lista: AchadoCaderno[] } | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const q = busca.trim();
  const pelosNomes = q.length > 1 && cadernos ? cadernos.filter((c) => semAcento(c.nome).includes(semAcento(q))).slice(0, 5) : [];
  useEffect(() => { if (focar) campo.current?.focus({ preventScroll: true }); }, [focar]);
  useEffect(() => {
    if (q.length < 2) { setAchados(null); return; }
    let vivo = true;
    const id = setTimeout(() => void api.procurarNoCaderno(q, cadernoId, 60).then((lista) => { if (vivo) setAchados({ de: q, lista }); }, () => { if (vivo) setAchados({ de: q, lista: [] }); }), 220);
    return () => { vivo = false; clearTimeout(id); };
  }, [q, cadernoId]);
  const lista = achados?.lista ?? [];
  const total = lista.length + pelosNomes.length;
  const umSo = !!cadernoId;
  return (
    <div className="cad-achar">
      <div className="cad-achar-campo">
        <Nanquim desenho="lupa" className="cad-ic" />
        <input ref={campo} type="search" data-foco="" className="entrada-texto" aria-label={umSo ? t.aqui : t.todos} placeholder={umSo ? t.aqui : t.todos} autoCapitalize="none" autoComplete="off" enterKeyHint="search"
          value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && lista[0]) { e.preventDefault(); aoIr(lista[0]); } }} />
      </div>
      <p className="visualmente-oculto" role="status">{achados && achados.de === q ? t.quantos(total) : ""}</p>
      {total > 0 && (
        <ul className="cad-achados">
          {pelosNomes.map((c) => (
            <li key={c.id}><button type="button" onClick={() => aoAbrir?.(c)}><strong>{c.nome}</strong><small>{textos.caderno.modos[c.modo]}</small></button></li>
          ))}
          {lista.map((a) => (
            <li key={`${a.paginaId}${a.aulaId}`}>
              <button type="button" onClick={() => aoIr(a)}>
                <small>{[umSo ? "" : a.cadernoNome, a.aulaId ? t.gravacao(a.titulo) : a.modo === "caderno" ? t.pagina(a.numero, a.onde === "titulo" ? "" : a.titulo) : umSo ? "" : textos.caderno.modos[a.modo]].filter(Boolean).join(", ")}</small>
                <span>{a.antes}<mark>{a.achado}</mark>{a.depois}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {achados && achados.de === q && !total && <p className="cad-achar-nada">{t.nada}</p>}
      <p className="cad-ajuda">{t.ajuda}</p>
    </div>
  );
}

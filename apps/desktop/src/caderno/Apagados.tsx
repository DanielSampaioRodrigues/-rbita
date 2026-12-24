// O que foi apagado e ainda dá para recuperar: cadernos inteiros e páginas soltas. Nada sai
// sozinho daqui: só quando a pessoa apaga de vez.
import { lerCena, type Cena } from "@orbita/caderno";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Button } from "react-aria-components";
import { api, type ApagadoCaderno, type PaginaCaderno } from "../api";
import { useRecado } from "../app/Recado";
import { Confirmar, Janela } from "../componentes/Janela";
import { avisarMudanca } from "../dados";
import { textos } from "../textos/pt-BR";
import { quandoFoi } from "./onde";

const t = textos.caderno.apagados;
type Miniatura = ComponentType<{ pagina: PaginaCaderno; cena: Cena | undefined; imagemUrl: (id: string) => string | undefined; largura: number }>;
const nomeDe = (a: ApagadoCaderno) => (a.tipo === "caderno" ? a.nome : a.nome || t.pagina);

export function JanelaApagados({ aberta, cadernoId, Miniatura, aoFechar, aoVoltou }: { aberta: boolean; /** Só as páginas deste caderno. */ cadernoId?: string; Miniatura: Miniatura; aoFechar: () => void; aoVoltou?: () => void }) {
  return <Janela titulo={cadernoId ? t.tituloPaginas : t.titulo} aberta={aberta} aoFechar={aoFechar}>{aberta && <Lista cadernoId={cadernoId} Miniatura={Miniatura} aoVoltou={aoVoltou} />}</Janela>;
}

function Lista({ cadernoId, Miniatura, aoVoltou }: { cadernoId?: string; Miniatura: Miniatura; aoVoltou?: () => void }) {
  const recado = useRecado();
  const [lista, setLista] = useState<ApagadoCaderno[] | null>(null);
  const [saindo, setSaindo] = useState<ApagadoCaderno | "tudo" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ler = useCallback(() => api.listarApagadosCaderno(cadernoId).then(setLista, () => setLista([])), [cadernoId]);
  useEffect(() => void ler(), [ler]);
  const fazer = async (f: () => Promise<void>, frase: string) => {
    if (ocupado) return;
    setOcupado(true);
    try { await f(); recado(frase); } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
    await ler();
    setOcupado(false);
    avisarMudanca();
  };
  if (!lista) return null;
  if (!lista.length) return <p className="texto-suave">{t.vazio}</p>;
  return (
    <>
      <p className="texto-suave">{t.explica}</p>
      <ul className="cad-apagados">
        {lista.map((a) => (
          <li key={a.id}>
            <Previa apagado={a} Miniatura={Miniatura} />
            <span className="cad-apagado-nome">
              <strong>{nomeDe(a)}</strong>
              <small>{a.tipo === "caderno" ? t.deCaderno(textos.caderno.modos[a.modo], a.modo === "caderno" ? a.paginas : 0, quandoFoi(a.quando)) : t.dePagina(cadernoId ? "" : a.cadernoNome, quandoFoi(a.quando))}</small>
            </span>
            <span className="cad-apagado-acoes">
              <Button className="botao" isDisabled={ocupado} aria-label={`${t.recuperar}: ${nomeDe(a)}`} onPress={() => void fazer(async () => { await api.recuperarApagadoCaderno(a.id); aoVoltou?.(); }, a.tipo === "caderno" ? t.voltouCaderno : t.voltouPagina(a.cadernoNome))}>{t.recuperar}</Button>
              <Button className="botao leve" isDisabled={ocupado} aria-label={`${t.deVez}: ${nomeDe(a)}`} onPress={() => setSaindo(a)}>{t.deVez}</Button>
            </span>
          </li>
        ))}
      </ul>
      {lista.length > 1 && <div className="janela-acoes"><Button className="botao leve" isDisabled={ocupado} onPress={() => setSaindo("tudo")}>{t.tudoDeVez}</Button></div>}
      <Confirmar titulo={t.deVez} texto={!saindo ? "" : saindo === "tudo" ? t.confirmarTudo(lista.length) : t.confirmar(nomeDe(saindo))} confirmar={t.deVez} aberta={saindo !== null} aoCancelar={() => setSaindo(null)}
        aoConfirmar={() => { const quais = saindo === "tudo" ? lista : saindo ? [saindo] : []; setSaindo(null); void fazer(async () => { for (const a of quais) await api.apagarDeVezCaderno(a.id); }, t.foi); }} />
    </>
  );
}

/** A página apagada em miniatura: por ela se reconhece mais rápido do que pela data. */
function Previa({ apagado: a, Miniatura }: { apagado: ApagadoCaderno; Miniatura: Miniatura }) {
  const [cena, setCena] = useState<Cena>();
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!a.pagina) return;
    let vivo = true;
    const folha = (a.pagina.papel as { anexoId?: string } | null)?.anexoId;
    void api.cenaApagadaCaderno(a.pagina.id).then((txt) => {
      if (!vivo) return;
      const c = lerCena(txt);
      setCena(c);
      for (const id of new Set([...(folha ? [folha] : []), ...c.elementos.flatMap((e) => (e.tipo === "imagem" ? [e.anexoId] : []))])) void api.imagemAnexo(id).then((u) => { if (vivo) setUrls((m) => ({ ...m, [id]: u })); }, () => {});
    }, () => {});
    return () => { vivo = false; };
  }, [a.pagina]);
  return <span className="cad-apagado-previa" aria-hidden="true">{a.pagina && cena && <Miniatura pagina={a.pagina} cena={cena} imagemUrl={(id) => urls[id]} largura={64} />}</span>;
}

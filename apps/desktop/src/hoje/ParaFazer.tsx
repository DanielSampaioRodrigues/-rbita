import { closestCenter, DndContext, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Form } from "react-aria-components";
import { api } from "../api";
import { certeiros } from "../app/coisas";
import { useRecado } from "../app/Recado";
import { Nanquim, Visto } from "../app/secoes";
import { Campo } from "../componentes/Campo";
import { Janela } from "../componentes/Janela";
import { avisarMudanca } from "../dados";
import { semAcento } from "../fichas";
import { ArrowDown, ArrowUp, Pencil } from "../icones";
import { textos } from "../textos/pt-BR";
import { abertas, deVolta, feita, feitasHoje, mudarLugar, naoFeita, paraTrazer, porParaFazer, type Fazer } from "./listaFazer";
import { useParado } from "./RodaDoDia";

const t = textos.fazer;
/** O tempo de a tinta riscar e a pessoa ver que marcou, antes de a linha descer. */
const RISCO_MS = 620;
/** Com muita coisa feita, só as últimas ficam à vista: o que falta não pode sumir embaixo delas. */
const FEITAS_A_VISTA = 3;

/** A lista "Para fazer" do Hoje. As regras ficam em `listaFazer.ts`. */
export function ParaFazer({ lista, agora }: { lista: Fazer[]; agora: Date }) {
  const recado = useRecado();
  const parado = useParado();
  const secao = useRef<HTMLElement>(null);
  const [riscando, setRiscando] = useState<Set<string>>(new Set());
  const [mudando, setMudando] = useState<string | null>(null);
  const [trazendo, setTrazendo] = useState(false);
  const [todas, setTodas] = useState(false);
  // Quem enxerga vê a lista mudar; quem usa leitor de tela ouve. Um recado na tela seria barulho.
  const [dito, setDito] = useState("");
  const relogios = useRef<number[]>([]);
  useEffect(() => () => relogios.current.forEach((r) => clearTimeout(r)), []);
  // No toque, segurar um instante: rolar a tela continua rolando a tela.
  const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }));

  // O que acabou de ser marcado fica no lugar até a tinta terminar.
  const emVista = useMemo(() => lista.map((f): Fazer => (riscando.has(f.id) ? { ...f, estado: "aberta" } : f)), [lista, riscando]);
  const fila = abertas(emVista), feitas = feitasHoje(emVista, agora);
  const antigas = useMemo(() => { const p = paraTrazer(lista, agora); return [...p.depois, ...p.jaFeitas]; }, [lista, agora]);
  const aberta = fila.find((f) => f.id === mudando);

  const tentar = async (fazer: () => Promise<unknown>) => {
    try { await fazer(); avisarMudanca(); return true; } catch (e) { recado(e instanceof Error ? e.message : String(e)); return false; }
  };
  const riscar = (f: Fazer) => {
    if (riscando.has(f.id)) return;
    if (!parado) {
      setRiscando((s) => new Set(s).add(f.id));
      relogios.current.push(window.setTimeout(() => setRiscando((s) => { const n = new Set(s); n.delete(f.id); return n; }), RISCO_MS));
    }
    void tentar(() => api.salvarFicha(feita(f)));
  };
  const mover = async (id: string, para: number, comFoco = false) => {
    const novas = mudarLugar(emVista, id, para);
    if (!novas.length) return;
    await tentar(async () => { for (const f of novas) await api.salvarFicha(f); });
    setDito(t.foiPara(fila.find((f) => f.id === id)!.titulo, Math.max(0, Math.min(fila.length - 1, para)) + 1));
    if (comFoco) setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) secao.current?.querySelector<HTMLElement>(`[data-id="${id}"] .abre`)?.focus(); }, 60);
  };
  const soltar = ({ active, over }: DragEndEvent) => { if (over && over.id !== active.id) void mover(String(active.id), fila.findIndex((f) => f.id === over.id)); };

  return (
    <section ref={secao} aria-labelledby="hoje-fazer">
      <div className="bloco-topo">
        <h2 id="hoje-fazer">{t.titulo}</h2>
        {antigas.length > 0 && <Button className="texto-botao" onPress={() => setTrazendo(true)}>{t.trazer}</Button>}
      </div>
      {fila.length > 0 && (
        <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={soltar}>
          <SortableContext items={fila.map((f) => f.id)} strategy={verticalListSortingStrategy}>
            <ul className="lista-simples sem-marcador fazer-abertas" aria-label={t.titulo}>
              {fila.map((f, i) => <LinhaAberta key={f.id} f={f} riscada={riscando.has(f.id)} aoRiscar={() => riscar(f)} aoMudar={() => setMudando(f.id)} aoMover={(d) => void mover(f.id, i + d, true)} />)}
            </ul>
          </SortableContext>
        </DndContext>
      )}
      <NovaCoisa antigas={antigas} aoDizer={setDito} />
      <p className="visualmente-oculto" role="status">{dito}</p>
      {feitas.length > 0 && (
        <ul className="lista-simples sem-marcador" aria-label={t.feitasHoje}>
          {(todas || feitas.length <= FEITAS_A_VISTA + 1 ? feitas : feitas.slice(-FEITAS_A_VISTA)).map((f) => (
            <li key={f.id} className="linha fazer feito">
              <button type="button" className="abre" aria-pressed="true" aria-label={t.desfazer(f.titulo)} onClick={() => void tentar(() => api.salvarFicha(naoFeita(f)))}>
                <Visto /><span className="linha-txt"><span className="linha-nome"><span className="risco">{f.titulo}</span></span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {feitas.length > FEITAS_A_VISTA + 1 && <Button className="texto-botao" aria-expanded={todas} onPress={() => setTodas((v) => !v)}>{todas ? t.menosFeitas : t.maisFeitas}</Button>}

      <Janela titulo={t.mudarTitulo} aberta={!!aberta} aoFechar={() => setMudando(null)}>
        {aberta && <FormFazer f={aberta} onde={fila.indexOf(aberta)} quantas={fila.length} aoMover={(para) => void mover(aberta.id, para)} aoFechar={() => setMudando(null)} tentar={tentar} />}
      </Janela>
      <Janela titulo={t.trazer} aberta={trazendo} aoFechar={() => setTrazendo(false)}>
        {trazendo && <Trazer lista={lista} agora={agora} tentar={tentar} aoFechar={() => setTrazendo(false)} />}
      </Janela>
    </section>
  );
}

function LinhaAberta({ f, riscada, aoRiscar, aoMudar, aoMover }: { f: Fazer; riscada: boolean; aoRiscar: () => void; aoMudar: () => void; aoMover: (delta: number) => void }) {
  // Só ponteiro e dedo: no teclado, Espaço risca, e Alt com as setas muda de lugar.
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: f.id });
  return (
    <li ref={setNodeRef} data-id={f.id} {...listeners} className={`linha fazer${riscada ? " feito riscando" : ""}${isDragging ? " arrastando" : ""}`} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button type="button" className="abre" aria-pressed={riscada} aria-label={t.riscar(f.titulo)} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown" onClick={aoRiscar}
        onKeyDown={(e) => { if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); aoMover(e.key === "ArrowUp" ? -1 : 1); } }}>
        <Visto /><span className="linha-txt"><span className="linha-nome"><span className="risco">{f.titulo}</span></span></span>
      </button>
      <Button className="botao-icone discreto" aria-label={t.mudar(f.titulo)} onPress={aoMudar}><Pencil aria-hidden="true" size="1.05em" /></Button>
    </li>
  );
}

/** A linha em branco no fim da lista. Colar várias linhas põe várias coisas de uma vez. */
function NovaCoisa({ antigas, aoDizer }: { antigas: Fazer[]; aoDizer: (x: string) => void }) {
  const recado = useRecado();
  const [texto, setTexto] = useState("");
  const [perto, setPerto] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const achadas = perto && !texto.includes("\n") ? certeiros(antigas.map((f) => ({ id: f.id, nome: f.titulo })), texto.trim(), 3) : [];
  useLayoutEffect(() => { const c = campo.current; if (c) { c.style.height = "auto"; c.style.height = `${c.scrollHeight}px`; } }, [texto]);

  const por = async (v: string) => {
    if (!v.trim()) return;
    try {
      const r = await porParaFazer(v);
      setTexto("");
      avisarMudanca();
      if (r.postas.length) aoDizer(r.postas.length > 1 ? t.postas(r.postas.length) : t.posta(r.postas[0]));
      else if (r.jaEstavam.length) recado(t.jaEsta(r.jaEstavam[0]));
      // A lista cresceu: a linha de escrever continua à vista, pronta para a próxima. Quem já foi para outro lugar fica lá.
      setTimeout(() => {
        const c = campo.current, foco = document.activeElement;
        if (!c || (foco && foco !== document.body && !c.form?.contains(foco))) return;
        c.focus();
        c.scrollIntoView({ block: "nearest" });
      }, 60);
    } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };
  return (
    <form className="fazer-nova" onSubmit={(e: FormEvent) => { e.preventDefault(); void por(texto); }}
      onFocus={() => setPerto(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPerto(false); }}
      onKeyDown={(e) => { if (e.key === "Escape" && achadas.length) { e.stopPropagation(); setPerto(false); } }}>
      <span className="astro" aria-hidden="true"><Nanquim desenho="mais" /></span>
      <textarea ref={campo} className="fazer-campo" rows={1} value={texto} onChange={(e) => { setTexto(e.target.value); setPerto(true); }} placeholder={t.exemplo} aria-label={t.campo} autoComplete="off" enterKeyHint="done"
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void por(texto); } }} />
      {texto.trim() && <Button className="botao-icone" type="submit" aria-label={t.por}><span className="astro" aria-hidden="true"><Nanquim desenho="seta" /></span></Button>}
      {achadas.length > 0 && (
        <ul className="destinos destinos-achados" aria-label={t.jaEscritas}>
          {achadas.map((a) => <li key={a.id}><button type="button" className="destino-achado" onClick={() => void por(a.nome)}><span className="quebra">{a.nome}</span><small>{t.trazerEsta}</small></button></li>)}
        </ul>
      )}
    </form>
  );
}

type Tentar = (f: () => Promise<unknown>) => Promise<boolean>;

function FormFazer({ f, onde, quantas, aoMover, aoFechar, tentar }: { f: Fazer; onde: number; quantas: number; aoMover: (para: number) => void; aoFechar: () => void; tentar: Tentar }) {
  const [texto, setTexto] = useState(f.titulo);
  const nome = texto.trim();
  const gravar = async (fazer: () => Promise<unknown>) => { if (await tentar(fazer)) aoFechar(); };
  return (
    <Form className="formulario" onSubmit={(e) => { e.preventDefault(); if (nome) void gravar(() => api.salvarFicha({ ...f, titulo: nome })); }}>
      <Campo rotulo={t.form.nome} valor={texto} aoMudar={setTexto} autoFocus />
      {quantas > 1 && (
        <div className="campo" role="group" aria-label={t.form.lugar(onde + 1, quantas)}>
          <span className="campo-rotulo">{t.form.lugar(onde + 1, quantas)}</span>
          <div className="botoes">
            <Button className="botao com-icone" isDisabled={onde === 0} onPress={() => aoMover(onde - 1)}><ArrowUp aria-hidden="true" size="1em" /> {t.form.subir}</Button>
            <Button className="botao com-icone" isDisabled={onde === quantas - 1} onPress={() => aoMover(onde + 1)}><ArrowDown aria-hidden="true" size="1em" /> {t.form.descer}</Button>
          </div>
        </div>
      )}
      <div className="campo">
        <Button className="botao fazer-depois" onPress={() => void gravar(() => api.salvarFicha({ ...f, titulo: nome || f.titulo, estado: "depois" }))}>{t.form.depois}</Button>
        <p className="campo-ajuda">{t.form.depoisAjuda}</p>
      </div>
      <div className="janela-acoes">
        <Button className="texto-botao separado" onPress={() => void gravar(() => api.excluirFicha(f.id))}>{t.form.apagar}</Button>
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" type="submit" isDisabled={!nome}>{textos.comum.salvar}</Button>
      </div>
    </Form>
  );
}

/** Tudo o que já foi escrito e não está na lista. A janela não se mexe enquanto a pessoa escolhe: o que ela põe só ganha um visto. */
function Trazer({ lista, agora, tentar, aoFechar }: { lista: Fazer[]; agora: Date; tentar: Tentar; aoFechar: () => void }) {
  const [antes] = useState(() => paraTrazer(lista, agora));
  const [postas, setPostas] = useState<Set<string>>(new Set());
  const [busca, setBusca] = useState("");
  const q = semAcento(busca);
  const grupos = [{ nome: t.deixadas, itens: antes.depois }, { nome: t.jaFeitas, itens: antes.jaFeitas }]
    .map((g) => ({ ...g, itens: g.itens.filter((f) => semAcento(f.titulo).includes(q)) })).filter((g) => g.itens.length);
  const tocar = async (f: Fazer) => {
    const tem = postas.has(f.id);
    if (!(await tentar(() => api.salvarFicha(tem ? f : deVolta(f, lista))))) return;
    setPostas((s) => { const n = new Set(s); if (tem) n.delete(f.id); else n.add(f.id); return n; });
  };
  return (
    <div className="formulario">
      <p className="texto-suave">{t.trazerAjuda}</p>
      {antes.depois.length + antes.jaFeitas.length > 8 && <Campo rotulo={t.procurar} valor={busca} aoMudar={setBusca} semDitado />}
      <div className="fazer-trazer">
        {grupos.map((g) => (
          <section key={g.nome} aria-label={g.nome}>
            <h3>{g.nome}</h3>
            <ul className="lista-simples sem-marcador">
              {g.itens.map((f) => (
                <li key={f.id}>
                  <button type="button" className="linha" aria-pressed={postas.has(f.id)} onClick={() => void tocar(f)}>
                    <span className="linha-txt"><span className="linha-nome">{f.titulo}</span></span>
                    {postas.has(f.id) && <small className="texto-suave">{t.naLista}</small>}
                    <span className="astro" aria-hidden="true"><Nanquim desenho={postas.has(f.id) ? "certo" : "mais"} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!grupos.length && <p className="texto-suave">{t.nadaAchado}</p>}
      </div>
      <div className="janela-acoes"><Button className="botao principal" onPress={aoFechar}>{t.pronto}</Button></div>
    </div>
  );
}

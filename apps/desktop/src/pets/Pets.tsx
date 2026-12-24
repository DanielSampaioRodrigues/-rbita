import { useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { chaveDia, dataCurta, dataLonga, quandoFoi } from "../agenda/datas";
import { acertarComAgenda, porNaAgenda } from "../agenda/fichaNaAgenda";
import { api } from "../api";
import { pegarPedido } from "../app/abrirDepois";
import { Cabeca } from "../app/Cabeca";
import { useRecado } from "../app/Recado";
import { Janela } from "../componentes/Janela";
import { avisarMudanca } from "../dados";
import { novaFicha, useFichas } from "../fichas";
import { textos } from "../textos/pt-BR";
import { Cartao } from "./Cartao";
import { bicho, cuidadosDe, fizEm, idade, jaForam, oQueVem, proximaVez, sugestoes, type Cuidado, type DadosCuidado, type DadosPet, type DadosVem, type Pet, type Vem } from "./contas";
import { FormCuidado, FormPet, FormVem } from "./Formularios";
import { Retrato } from "./Retrato";

const t = textos.pets;
const POUCOS = 4;

const petNovo = (): Pet => novaFicha<DadosPet>("pet", "", { especie: "gato", nasceu: "", foto: null });
const vemNovo = (pet: string): Vem => novaFicha<DadosVem>("pet_vem", "", { data: "", hora: "", repete: "nao", eventoId: null }, { paiId: pet });
const cuidadoNovo = (pet: string, nome = ""): Cuidado => novaFicha<DadosCuidado>("pet_cuidado", nome, { vezes: [] }, { paiId: pet });

/** Pets: os retratos no alto; de quem está escolhido, o que vem e faz quanto tempo que cada cuidado foi feito. */
export function PaginaPets() {
  const pets = useFichas<DadosPet>("pet");
  const vens = useFichas<DadosVem>("pet_vem");
  const cuidados = useFichas<DadosCuidado>("pet_cuidado");
  const [escolhido, setEscolhido] = useState<string | null>(() => pegarPedido("pet"));
  const [mudando, setMudando] = useState<Pet | null>(null);
  const [cartao, setCartao] = useState(false);

  // Quem mudou o compromisso na Agenda vê a data certa aqui.
  useEffect(() => {
    if (vens) void acertarComAgenda(vens.filter((v) => v.estado !== "feito")).then((n) => { if (n) avisarMudanca(); }, () => {});
  }, [vens]);

  if (!pets || !vens || !cuidados) return null;
  const emOrdem = [...pets].sort((a, b) => a.criadoEm - b.criadoEm);
  const pet = emOrdem.find((p) => p.id === escolhido) ?? emOrdem[0];
  const hoje = chaveDia(new Date());

  return (
    <div className="pagina pagina-pets com-manchas">
      <Cabeca titulo={textos.secoes.pets} intro={t.intro}>
        {pet && <Button className="botao" onPress={() => setCartao(true)}>{t.cartao.abrir}</Button>}
      </Cabeca>

      {!pet ? (
        <div className="pets-vazio">
          <div className="pets-fila" aria-hidden="true"><Retrato dados={{ especie: "gato" }} vez={0} /><Retrato dados={{ especie: "cao" }} vez={1} /></div>
          <p>{t.vazio}</p>
          <Button className="botao principal" onPress={() => setMudando(petNovo())}>{t.adicionarPet}</Button>
        </div>
      ) : (
        <>
          <div className="pets-topo">
            <div className="pets-fila" role="group" aria-label={t.escolher}>
              {emOrdem.map((p, i) => (
                <button key={p.id} type="button" className="pet" aria-pressed={p.id === pet.id} onClick={() => setEscolhido(p.id)}><Retrato dados={p.dados} vez={i} />{p.titulo}</button>
              ))}
              <Button className="texto-botao" onPress={() => setMudando(petNovo())} aria-label={t.adicionarPet}>{t.adicionar}</Button>
            </div>
            <p className="pets-quem">
              {[bicho(pet.dados), idade(pet.dados.nasceu, hoje)].filter(Boolean).join(", ")}
              <Button className="texto-botao" onPress={() => setMudando(pet)} aria-label={t.mudarDadosDe(pet.titulo)}>{t.mudarDados}</Button>
            </p>
          </div>
          <div className="dois" key={pet.id}>
            <OQueVem pet={pet} vens={vens} hoje={hoje} />
            <FazQuanto pet={pet} cuidados={cuidadosDe(cuidados, pet.id)} hoje={hoje} />
          </div>
        </>
      )}

      <Janela titulo={mudando?.titulo || t.formPet.novo} aberta={!!mudando} aoFechar={() => setMudando(null)}>
        {mudando && <FormPet key={mudando.id || "novo"} pet={mudando} vens={vens} aoSalvar={setEscolhido} aoFechar={() => setMudando(null)} />}
      </Janela>
      <Janela titulo={pet ? t.cartao.titulo(pet.titulo) : ""} aberta={cartao && !!pet} aoFechar={() => setCartao(false)}>
        {pet && <Cartao key={pet.id} pet={pet} vens={vens} aoFechar={() => setCartao(false)} />}
      </Janela>
    </div>
  );
}

function OQueVem({ pet, vens, hoje }: { pet: Pet; vens: Vem[]; hoje: string }) {
  const recado = useRecado();
  const [aberto, setAberto] = useState<Vem | null>(null);
  const [todas, setTodas] = useState(false);
  const lista = oQueVem(vens, pet.id), foram = jaForam(vens, pet.id);

  const jaFoi = async (v: Vem) => {
    try {
      const data = proximaVez(v.dados.data, v.dados.repete);
      await api.salvarFicha({ ...v, estado: "feito" });
      if (data) {
        const eventoId = v.dados.eventoId ? await porNaAgenda(null, { titulo: t.agenda(pet.titulo, v.titulo), data, hora: v.dados.hora, notas: v.notas }) : null;
        await api.salvarFicha({ ...v, id: "", estado: "", dados: { ...v.dados, data, eventoId } });
      }
      avisarMudanca();
      recado(data ? t.proxima(v.titulo, dataLonga(data, hoje)) : t.guardado(v.titulo));
    } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };

  const linha = (v: Vem) => {
    const { data, hora, repete } = v.dados, feito = v.estado === "feito", todoDia = repete === "diaria", passou = !feito && !todoDia && !!data && data < hoje;
    const quando = todoDia ? hora || t.todoDia : data ? dataCurta(data, hoje) : "";
    // Bem mais para a frente, a data curta é só o ano: o dia vai embaixo.
    const longe = !feito && /^\d{4}$/.test(quando) && dataLonga(data, hoje);
    const det = todoDia ? (hora ? t.todoDia : "") : [passou && t.jaPassou, longe, hora && !passou && !feito && t.as(hora)].filter(Boolean).join(", ") || v.notas.split("\n")[0];
    return (
      <li key={v.id} className="linha compra">
        <button type="button" className="abre" onClick={() => setAberto(v)} aria-label={[t.abrir(v.titulo), todoDia ? `${t.todoDia} ${hora}` : data && dataLonga(data, hoje), det].filter(Boolean).join(". ")}>
          <span className="linha-hora data">{quando}</span>
          <span className="linha-txt"><span className="linha-nome">{v.titulo}</span>{det && <small>{det}</small>}</span>
        </button>
        {!feito && !todoDia && data && data <= hoje && <Button className="botao pequeno" onPress={() => void jaFoi(v)} aria-label={t.jaFoiNome(v.titulo)}>{t.jaFoi}</Button>}
      </li>
    );
  };

  return (
    <div className="coluna">
      <section className="bloco" aria-labelledby="pets-vem">
        <div className="bloco-topo"><h2 id="pets-vem">{t.oQueVem}</h2><Button className="texto-botao" onPress={() => setAberto(vemNovo(pet.id))} aria-label={t.marcarAlgo}>{t.marcar}</Button></div>
        {lista.length === 0 ? <p className="linha vazia">{t.semVem}</p> : <ul className="lista-simples sem-marcador">{lista.map(linha)}</ul>}
      </section>
      {foram.length > 0 && (
        <section className="bloco" aria-labelledby="pets-foram">
          <h2 id="pets-foram">{t.jaForam}</h2>
          <ul className="lista-simples sem-marcador">{(todas ? foram : foram.slice(0, POUCOS)).map(linha)}</ul>
          {foram.length > POUCOS && <div><Button className="texto-botao" onPress={() => setTodas(!todas)}>{todas ? t.verMenos : t.verTudo(foram.length)}</Button></div>}
        </section>
      )}
      <Janela titulo={aberto?.titulo || t.formVem.novo} aberta={!!aberto} aoFechar={() => { setAberto(null); avisarMudanca(); }}>
        {aberto && <FormVem key={aberto.id || "novo"} vem={aberto} pet={pet} aoFechar={() => setAberto(null)} />}
      </Janela>
    </div>
  );
}

function FazQuanto({ pet, cuidados, hoje }: { pet: Pet; cuidados: Cuidado[]; hoje: string }) {
  const recado = useRecado();
  const [aberto, setAberto] = useState<Cuidado | null>(null);
  const tentar = async (f: () => Promise<unknown>) => { try { await f(); avisarMudanca(); } catch (e) { recado(e instanceof Error ? e.message : String(e)); } };
  const anotar = (c: Cuidado, vezes: string[]) => tentar(() => api.salvarFicha({ ...c, dados: { vezes } }));
  const ideias = sugestoes(pet.dados.especie, cuidados);

  return (
    <section className="bloco" aria-labelledby="pets-faz">
      <div className="bloco-topo"><h2 id="pets-faz">{t.fazQuanto}</h2><Button className="texto-botao" onPress={() => setAberto(cuidadoNovo(pet.id))}>{t.outroCuidado}</Button></div>
      {cuidados.length > 0 && (
        <ul className="lista-simples sem-marcador">
          {cuidados.map((c) => {
            const { vezes } = c.dados, quando = vezes[0] ? quandoFoi(vezes[0], hoje) : t.semData, feitoHoje = vezes[0] === hoje;
            return (
              <li key={c.id} className="linha compra">
                <button type="button" className="abre" onClick={() => setAberto(c)} aria-label={`${t.abrir(c.titulo)}. ${quando}`}>
                  <span className="linha-txt"><span className="linha-nome">{c.titulo}</span><small>{quando}</small></span>
                </button>
                {feitoHoje
                  ? <Button className="texto-botao" onPress={() => void anotar(c, vezes.slice(1))} aria-label={t.desfazerNome(c.titulo)}>{t.desfazer}</Button>
                  : <Button className="botao pequeno" onPress={() => void anotar(c, fizEm(vezes, hoje))} aria-label={t.fizHojeNome(c.titulo)}>{t.fizHoje}</Button>}
              </li>
            );
          })}
        </ul>
      )}
      {cuidados.length < 3 && ideias.length > 0 && (
        <div className="pets-ideias">
          <p className="texto-suave">{t.semCuidados}</p>
          <div className="escolhas">{ideias.map((x) => <Button key={x} className="escolha" onPress={() => void tentar(() => api.salvarFicha(cuidadoNovo(pet.id, x)))}>{x}</Button>)}</div>
        </div>
      )}
      <Janela titulo={aberto?.titulo || t.formCuidado.novo} aberta={!!aberto} aoFechar={() => setAberto(null)}>
        {aberto && <FormCuidado key={aberto.id || "novo"} cuidado={aberto} aoFechar={() => setAberto(null)} />}
      </Janela>
    </section>
  );
}

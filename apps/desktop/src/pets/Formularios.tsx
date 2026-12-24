import { useState, type FormEvent } from "react";
import { Button, Form } from "react-aria-components";
import { chaveDia } from "../agenda/datas";
import { porNaAgenda } from "../agenda/fichaNaAgenda";
import { api, escolherArquivoParaAnexar } from "../api";
import { anexarNovos, Arquivos } from "../componentes/Arquivos";
import { Aviso, Campo } from "../componentes/Campo";
import { CampoData } from "../componentes/CampoData";
import { Escolha } from "../componentes/Escolha";
import { Interruptor } from "../componentes/Interruptor";
import { PeDaFicha, useGravar } from "../componentes/PeDaFicha";
import { Segmentado } from "../componentes/Segmentado";
import { reduzirImagem } from "../hobbies/midia";
import { ImagePlus } from "../icones";
import { textos } from "../textos/pt-BR";
import type { Cuidado, DadosPet, Especie, Pet, Repete, Vem } from "./contas";

const t = textos.pets;
const LADO_DA_FOTO = 900;

/** Põe a foto no pet (reduzida, para abrir rápido) e devolve o id do anexo. */
async function porFoto(pet: string, caminho: string): Promise<string> {
  const anexo = await api.anexarArquivo(pet, caminho);
  const tirar = () => api.excluirAnexo(anexo.id).catch(() => {});
  if (anexo.tipo !== "imagem") { await tirar(); throw new Error(t.formPet.naoImagem); }
  const r = await reduzirImagem(await api.imagemAnexo(anexo.id), LADO_DA_FOTO);
  if (!r) return anexo.id;
  const menor = await api.anexarBytes(pet, `foto.${r.ext}`, r.base64);
  await tirar();
  return menor.id;
}

export function FormPet({ pet, vens, aoSalvar, aoFechar }: { pet: Pet; vens: Vem[]; aoSalvar: (id: string) => void; aoFechar: () => void }) {
  const f = t.formPet;
  const [nome, setNome] = useState(pet.titulo);
  const [dados, setDados] = useState<DadosPet>(pet.dados);
  const [nova, setNova] = useState<string | null>(null);
  const { erro, gravar } = useGravar(aoFechar);
  const por = (p: Partial<DadosPet>) => setDados((d) => ({ ...d, ...p }));
  const temFoto = !!nova || !!dados.foto;

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    void gravar(async () => {
      const antiga = pet.dados.foto;
      let salvo = await api.salvarFicha({ ...pet, titulo: nome, dados: nova ? { ...dados, foto: antiga ?? null } : dados });
      aoSalvar(salvo.id);
      if (nova) salvo = await api.salvarFicha({ ...salvo, dados: { ...dados, foto: await porFoto(salvo.id, nova) } });
      if (antiga && antiga !== (salvo.dados as DadosPet).foto) await api.excluirAnexo(antiga).catch(() => {});
    });
  };
  const apagar = () => gravar(async () => {
    for (const v of vens.filter((x) => x.paiId === pet.id)) await porNaAgenda(v.dados.eventoId, null);
    await api.excluirFicha(pet.id);
  });

  return (
    <Form className="formulario" onSubmit={salvar}>
      <Campo rotulo={f.nome} valor={nome} aoMudar={setNome} maximo={60} semDitado autoFocus={!pet.id} />
      <Segmentado<Especie> rotulo={f.especie} valor={dados.especie} aoMudar={(especie) => por({ especie })} opcoes={(["gato", "cao", "outro"] as const).map((v) => ({ valor: v, nome: t.especies[v] }))} />
      {dados.especie === "outro" && <Campo rotulo={f.qual} valor={dados.qual ?? ""} aoMudar={(qual) => por({ qual })} maximo={40} semDitado descricao={f.qualAjuda} />}
      <div className="campo">
        <CampoData rotulo={f.nasceu} tipo="date" valor={dados.nasceu ?? ""} aoMudar={(nasceu) => por({ nasceu })} />
        <p className="campo-ajuda">{f.nasceuAjuda}</p>
      </div>
      <div className="campo" role="group" aria-label={f.foto}>
        <span className="campo-rotulo">{f.foto}</span>
        {nova && <p className="texto-suave">{nova.split(/[\\/]/).pop()}</p>}
        <div className="botoes">
          <Button className="botao pequeno com-icone" onPress={() => void escolherArquivoParaAnexar(true).then((c) => c && setNova(c))}><ImagePlus aria-hidden="true" size="1em" /> {temFoto ? f.trocarFoto : f.escolherFoto}</Button>
          {temFoto && <Button className="texto-botao" onPress={() => { setNova(null); por({ foto: null }); }}>{f.tirarFoto}</Button>}
        </div>
      </div>
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={pet.titulo} existe={!!pet.id} podeSalvar={!!nome.trim()} texto={f.apagarTexto} aoFechar={aoFechar} aoApagar={apagar} />
    </Form>
  );
}

export function FormVem({ vem, pet, aoFechar }: { vem: Vem; pet: Pet; aoFechar: () => void }) {
  const f = t.formVem;
  const [nome, setNome] = useState(vem.titulo);
  const [dados, setDados] = useState(vem.dados);
  const [notas, setNotas] = useState(vem.notas);
  const [naAgenda, setNaAgenda] = useState(!vem.id || !!vem.dados.eventoId || !vem.dados.data);
  const [novos, setNovos] = useState<string[]>([]);
  const { erro, gravar } = useGravar(aoFechar);
  const por = (p: Partial<Vem["dados"]>) => setDados((d) => ({ ...d, ...p }));
  const feito = vem.estado === "feito", todoDia = dados.repete === "diaria";
  const repeticoes = Object.keys(f.repeticoes) as Repete[];

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    void gravar(async () => {
      // Remédio de todo dia sem data começa hoje.
      const data = dados.data || (todoDia ? chaveDia(new Date()) : "");
      const eventoId = feito ? dados.eventoId ?? null
        : await porNaAgenda(dados.eventoId, naAgenda ? { titulo: t.agenda(pet.titulo, nome.trim()), data, hora: dados.hora, notas, todoDia, minutos: todoDia ? 15 : 60 } : null);
      const salvo = await api.salvarFicha({ ...vem, titulo: nome, notas, dados: { ...dados, data, eventoId } });
      await anexarNovos(salvo.id, novos);
    });
  };
  return (
    <Form className="formulario" onSubmit={salvar}>
      <Campo rotulo={f.nome} valor={nome} aoMudar={setNome} maximo={120} semDitado autoFocus={!vem.id} descricao={vem.id ? undefined : f.nomeAjuda} />
      {!feito && <Escolha rotulo={f.repete} valor={dados.repete} aoMudar={(repete) => por({ repete })} opcoes={repeticoes.map((v) => ({ valor: v, nome: f.repeticoes[v] }))} descricao={dados.repete === "nao" || todoDia ? undefined : f.repeteAjuda} />}
      <div className="linha-campos">
        {!todoDia && <CampoData rotulo={f.data} tipo="date" valor={dados.data} aoMudar={(data) => por({ data })} />}
        <CampoData rotulo={f.hora} tipo="time" valor={dados.hora} aoMudar={(hora) => por({ hora })} />
      </div>
      {!feito && (dados.data || todoDia) && <Interruptor rotulo={f.naAgenda} ligado={naAgenda} aoMudar={setNaAgenda} />}
      <Campo rotulo={f.notas} valor={notas} aoMudar={setNotas} multilinha />
      <Arquivos id={vem.id} novos={novos} aoMudar={setNovos} rotulo={f.arquivos} />
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={vem.titulo} existe={!!vem.id} podeSalvar={!!nome.trim()} texto={f.apagarTexto} aoFechar={aoFechar}
        aoApagar={() => gravar(async () => { await porNaAgenda(vem.dados.eventoId, null); await api.excluirFicha(vem.id); })} />
    </Form>
  );
}

export function FormCuidado({ cuidado, aoFechar }: { cuidado: Cuidado; aoFechar: () => void }) {
  const f = t.formCuidado;
  const [nome, setNome] = useState(cuidado.titulo);
  const [ultima, setUltima] = useState(cuidado.dados.vezes[0] ?? "");
  const { erro, gravar } = useGravar(aoFechar);
  return (
    <Form className="formulario" onSubmit={(e) => {
      e.preventDefault();
      if (!nome.trim()) return;
      const antigas = cuidado.dados.vezes.slice(1);
      void gravar(() => api.salvarFicha({ ...cuidado, titulo: nome, dados: { vezes: ultima ? [ultima, ...antigas.filter((d) => d < ultima)] : antigas } }));
    }}>
      <Campo rotulo={f.nome} valor={nome} aoMudar={setNome} maximo={80} semDitado autoFocus={!cuidado.id} />
      <div className="campo">
        <CampoData rotulo={f.ultima} tipo="date" valor={ultima} aoMudar={setUltima} />
        <p className="campo-ajuda">{f.ultimaAjuda}</p>
      </div>
      <Aviso>{erro}</Aviso>
      <PeDaFicha nome={cuidado.titulo} existe={!!cuidado.id} podeSalvar={!!nome.trim()} texto={f.apagarTexto} aoFechar={aoFechar} aoApagar={() => gravar(() => api.excluirFicha(cuidado.id))} />
    </Form>
  );
}

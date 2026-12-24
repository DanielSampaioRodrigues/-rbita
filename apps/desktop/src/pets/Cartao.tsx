import { useEffect, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { chaveDia } from "../agenda/datas";
import { api } from "../api";
import { useRecado } from "../app/Recado";
import { Campo } from "../componentes/Campo";
import { avisarMudanca } from "../dados";
import { BotaoPdf } from "../exportar/BotaoPdf";
import { folhaEmPdf, semMarcas } from "../exportar/folha";
import { useImagemAnexo } from "../organizacao/partes";
import { textos } from "../textos/pt-BR";
import { CAMPOS_DO_CARTAO, remediosDeTodoDia, textoDoCartao, type Pet, type Vem } from "./contas";

const t = textos.pets.cartao;

/** O cartão para quem vai cuidar. O que a pessoa escreve fica guardado no pet, para a próxima viagem. */
export function Cartao({ pet, vens, aoFechar }: { pet: Pet; vens: Vem[]; aoFechar: () => void }) {
  const [campos, setCampos] = useState(() => ({ remedios: remediosDeTodoDia(vens, pet.id), ...pet.dados.cartao }));
  const foto = useImagemAnexo(pet.dados.foto ?? "");
  const recado = useRecado();
  const texto = textoDoCartao(pet, campos, chaveDia(new Date()));
  const guardar = async () => {
    try { await api.salvarFicha({ ...pet, dados: { ...pet.dados, cartao: campos } }); avisarMudanca(); } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
  };
  // Fechar a janela de qualquer jeito também guarda: nada do que foi escrito se perde.
  const aoSair = useRef(guardar);
  const mudou = useRef(false);
  useEffect(() => { aoSair.current = guardar; });
  useEffect(() => () => { if (mudou.current) void aoSair.current(); }, []);
  const copiar = async () => {
    await guardar();
    try { await navigator.clipboard.writeText(semMarcas(texto)); recado(t.copiado); } catch { recado(textos.saude.resumo.semCopia); }
  };
  return (
    <div className="formulario">
      <p>{t.intro}</p>
      {CAMPOS_DO_CARTAO.map((c) => (
        <Campo key={c} rotulo={t.campos[c]} valor={campos[c] ?? ""} aoMudar={(v) => { mudou.current = true; setCampos((x) => ({ ...x, [c]: v })); }} multilinha descricao={t.ajudas[c]} />
      ))}
      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.fechar}</Button>
        <Button className="botao" onPress={() => void copiar()}>{t.copiar}</Button>
        <BotaoPdf principal nome={t.arquivo(pet.titulo)} fazer={async () => { await guardar(); return folhaEmPdf(t.titulo(pet.titulo), texto, foto); }} />
      </div>
    </div>
  );
}

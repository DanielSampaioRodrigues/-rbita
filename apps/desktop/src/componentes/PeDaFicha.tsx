import { useState } from "react";
import { Button } from "react-aria-components";
import { avisarMudanca } from "../dados";
import { textos } from "../textos/pt-BR";
import { Confirmar } from "./Janela";

const t = textos.comum.ficha;

/** Apagar, cancelar e salvar, com a pergunta antes de apagar. */
export function PeDaFicha({ nome, existe, podeSalvar, texto, aoApagar, aoFechar }: { nome: string; existe: boolean; podeSalvar: boolean; texto: string; aoApagar: () => Promise<void>; aoFechar: () => void }) {
  const [perguntando, setPerguntando] = useState(false);
  return (
    <div className="janela-acoes">
      {existe && <Button className="texto-botao separado" onPress={() => setPerguntando(true)}>{t.apagar}</Button>}
      <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
      <Button className="botao principal" type="submit" isDisabled={!podeSalvar}>{textos.comum.salvar}</Button>
      <Confirmar titulo={t.apagarTitulo(nome)} texto={texto} confirmar={t.apagar} aberta={perguntando} aoCancelar={() => setPerguntando(false)} aoConfirmar={() => { setPerguntando(false); void aoApagar(); }} />
    </div>
  );
}

/** Roda uma gravação e mostra o erro, se houver, na própria janela. */
export function useGravar(aoFechar: () => void) {
  const [erro, setErro] = useState<string | null>(null);
  const gravar = async (f: () => Promise<unknown>) => {
    setErro(null);
    try { await f(); avisarMudanca(); aoFechar(); } catch (e) { setErro(e instanceof Error ? e.message : String(e)); }
  };
  return { erro, gravar };
}

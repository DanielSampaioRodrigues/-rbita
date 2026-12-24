import { useState } from "react";
import { Button } from "react-aria-components";
import { useRecado } from "../app/Recado";
import { Janela } from "../componentes/Janela";
import { textos } from "../textos/pt-BR";
import { compartilhar, entregarArquivo, nomeDeArquivo, PrecisaDeToque } from "./entregar";

const t = textos.caderno.enviar;

/** "Guardar em PDF": prepara o arquivo e entrega do jeito do aparelho (Salvar como, baixar ou Compartilhar). */
export function BotaoPdf({ nome, fazer, principal }: { nome: string; fazer: () => Promise<Uint8Array>; principal?: boolean }) {
  const recado = useRecado();
  const [ocupado, setOcupado] = useState(false);
  const [pronto, setPronto] = useState<File | null>(null);
  const erro = (e: unknown) => recado(t.erro(e instanceof Error ? e.message : String(e)));
  const guardar = async () => {
    setOcupado(true);
    try {
      const arquivo = nomeDeArquivo(nome, "pdf");
      const e = await entregarArquivo(arquivo, "application/pdf", await fazer(), { nome: "PDF", extensao: "pdf" });
      if (e.como === "salvo" && e.onde) recado(t.salvo(e.onde));
      else if (e.como === "baixado") recado(t.baixado(arquivo));
      else if (e.como === "compartilhado") recado(t.compartilhado);
    } catch (e) {
      if (e instanceof PrecisaDeToque) setPronto(e.arquivo);
      else erro(e);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <>
      <Button className={principal ? "botao principal" : "botao"} isPending={ocupado} onPress={() => void guardar()}>{textos.comum.guardarPdf}</Button>
      <Janela titulo={t.prontoTitulo} aberta={!!pronto} aoFechar={() => setPronto(null)} pequena>
        <p>{pronto ? t.prontoTexto(pronto.name) : ""}</p>
        <div className="janela-acoes">
          <Button className="botao" onPress={() => setPronto(null)}>{textos.comum.fechar}</Button>
          <Button className="botao principal" autoFocus onPress={() => {
            const f = pronto;
            setPronto(null);
            if (f) void compartilhar(f).then((e) => { if (e.como === "compartilhado") recado(t.compartilhado); }, erro);
          }}>{t.compartilhar}</Button>
        </div>
      </Janela>
    </>
  );
}

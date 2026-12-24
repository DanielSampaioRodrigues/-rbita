import { abrirLink } from "../app/abrirLink";
import { useMemo, useState } from "react";
import { Button } from "react-aria-components";
import { useRecado } from "../app/Recado";
import { detalhesTecnicos } from "../app/problemas";
import { Campo } from "../componentes/Campo";
import { Interruptor } from "../componentes/Interruptor";
import { textos } from "../textos/pt-BR";
import { enderecoDoRecado, montarRecado } from "./recado";

const t = textos.ajuda.problema;

/** Contar um problema: a pessoa escreve, vê tudo o que vai junto e ela mesma manda. */
export function ContarProblema() {
  const [texto, setTexto] = useState("");
  const [comDetalhes, setComDetalhes] = useState(true);
  const detalhes = useMemo(detalhesTecnicos, []);
  const recado = useRecado();
  const tudo = montarRecado(texto, comDetalhes ? detalhes : null);
  const vazio = !texto.trim();
  const copiar = () => navigator.clipboard.writeText(tudo).then(() => recado(t.copiado), () => recado(t.naoCopiou));
  return (
    <div className="formulario">
      <p>{t.intro}</p>
      <Campo rotulo={t.campo} valor={texto} aoMudar={setTexto} multilinha descricao={t.campoAjuda} />
      <Interruptor rotulo={t.junto} ligado={comDetalhes} aoMudar={setComDetalhes} />
      {comDetalhes && (
        <>
          <p className="campo-ajuda">{t.juntoAjuda}</p>
          <pre className="ajuda-detalhes" tabIndex={0} aria-label={t.junto}>{detalhes}</pre>
        </>
      )}
      <div className="botoes">
        <Button className="botao principal" isDisabled={vazio} onPress={() => abrirLink(enderecoDoRecado(texto, tudo))}>{t.abrirPagina}</Button>
        <Button className="botao" isDisabled={vazio} onPress={() => void copiar()}>{t.copiar}</Button>
      </div>
      <p className="campo-ajuda">{t.publica}</p>
    </div>
  );
}

import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { api, escolherOndeSalvarBackup } from "../api";
import { textos } from "../textos/pt-BR";
import { anotarProblema, detalhesTecnicos } from "./problemas";

const t = textos.rede;

interface Props {
  /** tela: no lugar da tela que parou. parte: um aviso pequeno, o resto segue. geral: tudo parou. */
  tipo: "tela" | "parte" | "geral";
  /** O nome do que está aqui dentro, para o aviso e para o relato. */
  onde: string;
  aoHoje?: () => void;
  aoContar?: () => void;
  children: ReactNode;
}

/**
 * Rede de proteção: se um pedaço do Órbita quebra ao desenhar, só ele sai do ar. Sem isto, um
 * defeito em qualquer canto deixava a janela inteira em branco.
 */
export class Rede extends Component<Props, { parou: boolean; vezes: number }> {
  state = { parou: false, vezes: 0 };
  static getDerivedStateFromError() { return { parou: true }; }
  componentDidCatch(e: unknown, _info: ErrorInfo) {
    anotarProblema(this.props.onde, e);
    this.setState((s) => ({ vezes: s.vezes + 1 }));
  }
  render() {
    if (!this.state.parou) return this.props.children;
    const { tipo, onde, aoHoje, aoContar } = this.props;
    if (tipo === "geral") return <TudoParou />;
    if (tipo === "parte") return <ParteParou onde={onde} />;
    return <TelaParou deNovo={this.state.vezes > 1} aoAbrir={() => this.setState({ parou: false })} aoHoje={aoHoje} aoContar={aoContar} />;
  }
}

function TelaParou({ deNovo, aoAbrir, aoHoje, aoContar }: { deNovo: boolean; aoAbrir: () => void; aoHoje?: () => void; aoContar?: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  return (
    <div className="pagina rede" role="alert">
      <h1 ref={titulo} tabIndex={-1}>{t.telaTitulo}</h1>
      <p>{t.telaTexto}</p>
      {deNovo && <p>{t.telaDeNovo}</p>}
      <div className="botoes">
        {deNovo
          ? <Button className="botao principal" onPress={() => location.reload()}>{t.recarregar}</Button>
          : <Button className="botao principal" onPress={aoAbrir}>{t.abrirDeNovo}</Button>}
        {aoHoje && <Button className="botao" onPress={aoHoje}>{t.irHoje}</Button>}
        {aoContar && <Button className="texto-botao" onPress={aoContar}>{t.contar}</Button>}
      </div>
    </div>
  );
}

function ParteParou({ onde }: { onde: string }) {
  const [visto, setVisto] = useState(false);
  if (visto) return null;
  return (
    <div className="aviso-guardar" role="alert">
      <p>{t.parte(onde)}</p>
      <div className="botoes">
        <Button className="botao principal" onPress={() => location.reload()}>{t.recarregar}</Button>
        <Button className="botao" onPress={() => setVisto(true)}>{textos.comum.fechar}</Button>
      </div>
    </div>
  );
}

/** Última linha de defesa: não depende de nada do app além dos textos e das cores já aplicadas. */
function TudoParou() {
  const [recado, setRecado] = useState("");
  const salvar = async () => {
    try {
      const caminho = await escolherOndeSalvarBackup();
      if (!caminho) return;
      await api.fazerBackup(caminho);
      setRecado(t.copiaSalva);
    } catch { setRecado(t.copiaFalhou); }
  };
  const copiar = () => navigator.clipboard.writeText(detalhesTecnicos()).then(() => setRecado(t.copiado), () => setRecado(detalhesTecnicos()));
  return (
    <main className="acesso-centro rede-geral" role="alert">
      <div className="acesso-cartao">
        <h1>{t.geralTitulo}</h1>
        <p>{t.geralTexto}</p>
        <div className="botoes">
          <button type="button" className="botao principal" onClick={() => location.reload()}>{t.recarregar}</button>
          <button type="button" className="botao" onClick={() => void salvar()}>{t.salvarCopia}</button>
          <button type="button" className="texto-botao" onClick={() => void copiar()}>{t.copiarDetalhes}</button>
        </div>
        <p role="status" className="texto-suave">{recado}</p>
      </div>
    </main>
  );
}

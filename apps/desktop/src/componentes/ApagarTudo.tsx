import { useState } from "react";
import { Button, Checkbox } from "react-aria-components";
import { api, MODO_WEB } from "../api";
import { Download } from "../icones";
import { textos } from "../textos/pt-BR";
import { Aviso } from "./Campo";
import { useSalvarCopia } from "./GuardarCopia";
import { Janela } from "./Janela";

const t = textos.apagarTudo;

/** As preferências de tela também saem. No navegador, o endereço pode ser dividido com outras
 *  páginas: só saem as do Órbita. */
export function limparPreferencias(soDoOrbita: boolean) {
  for (const armazem of [() => localStorage, () => sessionStorage]) {
    try {
      const a = armazem();
      if (!soDoOrbita) { a.clear(); continue; }
      const nomes = Array.from({ length: a.length }, (_, i) => a.key(i) ?? "");
      for (const n of nomes) if (/^(orbita|caderno|documento|leitor|editor|aula)[-.]/.test(n)) a.removeItem(n);
    } catch { /* sem armazenamento: nada a limpar */ }
  }
}

/** A linha em Ajustes > Segurança. */
export function AjusteApagarTudo() {
  const [aberta, setAberta] = useState(false);
  return (
    <section className="cartao">
      <h2>{t.titulo}</h2>
      <p className="texto-suave">{t.explica}</p>
      <div className="botoes"><Button className="botao" onPress={() => setAberta(true)}>{t.abrir}</Button></div>
      <ApagarTudo aberta={aberta} aoFechar={() => setAberta(false)} />
    </section>
  );
}

/** Apagar tudo e voltar para a primeira vez. `trancado`: quem ficou de fora, sem o PIN e sem as palavras. */
export function ApagarTudo({ aberta, aoFechar, trancado = false }: { aberta: boolean; aoFechar: () => void; trancado?: boolean }) {
  return <Janela titulo={trancado ? t.tituloTrancado : t.titulo} aberta={aberta} aoFechar={aoFechar}><Conteudo aoFechar={aoFechar} trancado={trancado} /></Janela>;
}

function Conteudo({ aoFechar, trancado }: { aoFechar: () => void; trancado: boolean }) {
  const [entendi, setEntendi] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiou, setCopiou] = useState(false);
  const salvar = useSalvarCopia();
  const fazer = async (acao: () => Promise<void>) => {
    setOcupado(true);
    setErro(null);
    try { await acao(); } catch (e) { setErro(e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); }
  };
  const apagar = () => fazer(async () => {
    await api.apagarTudo();
    limparPreferencias(MODO_WEB);
    window.location.reload();
  });
  return (
    <>
      {trancado && <><p>{t.trancado}</p><p>{t.trancadoAntes}</p><ul className="lista-simples">{t.trancadoLista.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <p>{t.texto}</p>
      <p className="texto-suave">{t.oQueFica}</p>
      {!trancado && (
        <div className="botoes">
          <Button className="botao" isDisabled={ocupado} onPress={() => void fazer(async () => { if (await salvar()) setCopiou(true); })}>
            <Download aria-hidden="true" size="1em" /> {t.copiaAntes}
          </Button>
        </div>
      )}
      <Aviso tipo="ok">{copiou ? textos.copia.feita : null}</Aviso>
      <Checkbox className="caixa" isSelected={entendi} onChange={setEntendi}>
        <span className="caixa-quadrado" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
        </span>
        <span>{t.entendi}</span>
      </Checkbox>
      <Aviso>{erro}</Aviso>
      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.cancelar}</Button>
        <Button className="botao principal" isDisabled={!entendi || ocupado} onPress={() => void apagar()}>{ocupado ? textos.comum.aguarde : t.botao}</Button>
      </div>
    </>
  );
}

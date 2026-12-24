import { useEffect, useState } from "react";
import { Button } from "react-aria-components";
import { api, escolherOndeSalvarBackup, MODO_WEB, type Situacao } from "../api";
import { useRecado } from "../app/Recado";
import { usePreferencias } from "../estado";
import { Download } from "../icones";
import { textos } from "../textos/pt-BR";
import { Aviso } from "./Campo";
import { ChaveRecuperacao } from "./ChaveRecuperacao";
import { Janela } from "./Janela";

const t = textos.copia;

/** Salva um backup num arquivo e anota o dia (para o lembrete saber). Falso: a pessoa desistiu. */
export function useSalvarCopia(): () => Promise<boolean> {
  const { mudar } = usePreferencias();
  return async () => {
    const caminho = await escolherOndeSalvarBackup();
    if (!caminho) return false;
    await api.fazerBackup(caminho);
    mudar({ ultimaCopia: Date.now(), recuperacaoPendente: false });
    return true;
  };
}

/** Uma cópia de segurança num lugar só: as 6 palavras, que abrem a cópia, e o arquivo. */
export function GuardarCopia({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  return <Janela titulo={t.titulo} aberta={aberta} aoFechar={aoFechar}><Conteudo aoFechar={aoFechar} /></Janela>;
}

function Conteudo({ aoFechar }: { aoFechar: () => void }) {
  const [situacao, setSituacao] = useState<Situacao | null>(null);
  const [palavras, setPalavras] = useState<string[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const recado = useRecado();
  const salvar = useSalvarCopia();

  // Quem abre direto talvez nunca tenha visto as 6 palavras: mostra aqui. Com PIN, senha ou Hello,
  // elas ficam em Ajustes > Segurança, atrás da mesma trava.
  useEffect(() => {
    let vivo = true;
    void api.situacao().then(async (s) => {
      if (!vivo) return;
      setSituacao(s);
      if (s.modo !== "direto") return;
      const p = await api.verPalavras({ tipo: "aparelho" }).catch(() => null);
      if (vivo) setPalavras(p);
    }, () => {});
    return () => { vivo = false; };
  }, []);

  const guardar = async () => {
    setOcupado(true);
    setErro(null);
    try {
      if (await salvar()) { recado(t.feita); aoFechar(); }
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <p>{MODO_WEB ? t.porqueWeb : t.porque}</p>
      <h3>{t.palavrasTitulo}</h3>
      {palavras ? <><p className="texto-suave">{t.palavrasTexto}</p><ChaveRecuperacao palavras={palavras} /></>
        : situacao && <p className="texto-suave">{situacao.temSenha ? t.palavrasOuSenha : t.palavrasEmAjustes}</p>}
      <h3>{t.arquivoTitulo}</h3>
      <p className="texto-suave">{MODO_WEB ? t.arquivoWeb : t.arquivoTexto}</p>
      <Aviso>{erro}</Aviso>
      <div className="janela-acoes">
        <Button className="botao" onPress={aoFechar}>{textos.comum.fechar}</Button>
        <Button className="botao principal" isDisabled={ocupado} onPress={() => void guardar()}><Download aria-hidden="true" size="1.1em" /> {t.salvar}</Button>
      </div>
    </>
  );
}

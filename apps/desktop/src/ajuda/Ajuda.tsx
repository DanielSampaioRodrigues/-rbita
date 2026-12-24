import { abrirLink } from "../app/abrirLink";
import { useState } from "react";
import { Button, Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import notas from "../../notas-da-versao.md?raw";
import { pegarPedido } from "../app/abrirDepois";
import { Cabeca } from "../app/Cabeca";
import type { Secao } from "../app/secoes";
import { GuardarCopia } from "../componentes/GuardarCopia";
import { TextoRico } from "../componentes/TextoRico";
import { textos } from "../textos/pt-BR";
import { ContarProblema } from "./ContarProblema";
import { Licencas } from "./Licencas";

const t = textos.ajuda;
const ABAS = ["passos", "novidades", "problema", "sobre"] as const;
type Aba = (typeof ABAS)[number];

/** Só o que veio nesta versão (o arquivo guarda também as anteriores, depois do primeiro "---"). */
const NOVIDADES = notas.split(/\n---\n/)[0].trim();

interface Props {
  aoIr: (secao: Secao) => void;
  aoTudo: () => void;
  aoVerAtalhos: () => void;
  aoPlanoDeCrise: () => void;
}

/** Ajuda: os primeiros passos, o que mudou, contar um problema e quem fez o Órbita. */
export function Ajuda({ aoIr, aoTudo, aoVerAtalhos, aoPlanoDeCrise }: Props) {
  const [aba, setAba] = useState<Aba>(() => { const p = pegarPedido("abaAjuda"); return (ABAS as readonly string[]).includes(p ?? "") ? (p as Aba) : "passos"; });
  const [copiando, setCopiando] = useState(false);
  const abrir: Record<keyof typeof t.passos, (() => void) | undefined> = {
    anotar: undefined, achar: undefined, roda: undefined, fazer: () => aoIr("inicio"),
    barra: aoTudo, aparencia: () => aoIr("aparencia"), baixo: undefined, essencial: () => aoIr("energia"),
    crise: aoPlanoDeCrise, copia: () => setCopiando(true), teclado: aoVerAtalhos,
  };
  return (
    <div className="pagina ajuda">
      <Cabeca titulo={t.titulo} />
      <Tabs selectedKey={aba} onSelectionChange={(k) => setAba(k as Aba)}>
        <TabList className="abas" aria-label={t.titulo}>
          {ABAS.map((a) => <Tab key={a} id={a} className="aba">{t.abas[a]}</Tab>)}
        </TabList>

        <TabPanel id="passos" className="ajuda-painel">
          {(Object.keys(t.passos) as (keyof typeof t.passos)[]).map((id) => {
            const p = t.passos[id], ir = abrir[id];
            return (
              <div key={id} className="linha ajuda-passo">
                <div className="linha-txt"><h2 className="linha-nome">{p.nome}</h2><p>{p.texto}</p></div>
                {ir && "botao" in p && <Button className="escolha" onPress={ir}>{p.botao}</Button>}
              </div>
            );
          })}
        </TabPanel>

        <TabPanel id="novidades" className="ajuda-painel">
          <h2>{t.novidadesTitulo(__VERSAO__)}</h2>
          <TextoRico markdown={NOVIDADES} />
        </TabPanel>

        <TabPanel id="problema" className="ajuda-painel"><ContarProblema /></TabPanel>

        <TabPanel id="sobre" className="ajuda-painel">
          <h2>{t.sobre.titulo(__VERSAO__)}</h2>
          <p>{textos.atualizacao.autoria} {t.sobre.oQue}</p>
          <h3>{t.sobre.privacidadeTitulo}</h3>
          <p>{t.sobre.privacidade}</p>
          <div className="botoes">
            <Button className="botao" onPress={() => abrirLink(t.sobre.enderecoPrivacidade)}>{t.sobre.verPrivacidade}</Button>
          </div>
          <h3>{t.sobre.cuidadoTitulo}</h3>
          <p>{t.sobre.cuidado}</p>
          <h3>{t.sobre.licencaTitulo}</h3>
          <p>{textos.atualizacao.licenca}</p>
          <div className="botoes">
            <Button className="botao" onPress={() => abrirLink(t.sobre.enderecoCodigo)}>{t.sobre.verCodigo}</Button>
          </div>
          <Licencas />
        </TabPanel>
      </Tabs>
      <GuardarCopia aberta={copiando} aoFechar={() => setCopiando(false)} />
    </div>
  );
}

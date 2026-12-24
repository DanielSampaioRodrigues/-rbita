import { useEffect, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { api, type Hobby } from "../api";
import { pegarPedido } from "../app/abrirDepois";
import { Cabeca } from "../app/Cabeca";
import { useMudancas } from "../dados";
import { useFichas } from "../fichas";
import { Interesses, QuadroHobby } from "../hobbies/Hobbies";
import { textos } from "../textos/pt-BR";
import { Obras } from "./Obras";
import type { DadosObra } from "./listaObras";

const t = textos.lazer;
type Aba = "obras" | "interesses";
const ABAS: Aba[] = ["obras", "interesses"];
const CHAVE_ABA = "orbita.lazer.aba";
const lerAba = (): Aba | null => { try { return ABAS.find((a) => a === localStorage.getItem(CHAVE_ABA)) ?? null; } catch { return null; } };

/** Lazer: o que ver, ouvir e ler, e os interesses (os Hobbies de antes, com os quadros). */
export function PaginaLazer() {
  const obras = useFichas<DadosObra>("obra");
  const [hobbies, setHobbies] = useState<Hobby[] | null>(null);
  const [pedido] = useState(() => pegarPedido("hobby"));
  const [escolhida, setEscolhida] = useState<Aba | null>(() => (pedido ? "interesses" : lerAba()));
  const [quadro, setQuadro] = useState<string | null>(pedido);
  const mudancas = useMudancas();
  useEffect(() => { api.listarHobbies().then(setHobbies, () => setHobbies([])); }, [mudancas]);
  if (!obras || !hobbies) return null;

  const aberto = hobbies.find((h) => h.id === quadro);
  if (aberto) return <QuadroHobby hobby={aberto} aoFechar={() => setQuadro(null)} />;

  // Quem já tinha interesses guardados e ainda não usou as capas abre no que é seu.
  const aba = escolhida ?? (obras.length === 0 && hobbies.length > 0 ? "interesses" : "obras");
  const trocar = (a: Aba) => { setEscolhida(a); try { localStorage.setItem(CHAVE_ABA, a); } catch { /* sem armazenamento: vale só agora */ } };
  return (
    <div className="pagina pagina-lazer com-manchas">
      <Cabeca titulo={textos.secoes.hobbies} intro={t.intro} />
      <Tabs className="saude-tabs" selectedKey={aba} onSelectionChange={(k) => trocar(k as Aba)}>
        <TabList className="abas" aria-label={t.abas.rotulo}>{ABAS.map((a) => <Tab key={a} id={a} className="aba">{t.abas[a]}</Tab>)}</TabList>
        <TabPanel id="obras" className="saude-painel largo"><Obras obras={obras} /></TabPanel>
        <TabPanel id="interesses" className="saude-painel"><Interesses aoAbrir={(h) => setQuadro(h.id)} /></TabPanel>
      </Tabs>
    </div>
  );
}

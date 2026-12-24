import { useState } from "react";
import { Button } from "react-aria-components";
import { Janela } from "../componentes/Janela";
import { textos } from "../textos/pt-BR";

const t = textos.ajuda.licencas;
interface Dados { pecas: { nome: string; versao: string; licenca: string; texto: number }[]; textos: string[] }

/** As peças de outras pessoas que o Órbita usa, com a licença de cada uma (lista feita por scripts/licencas.cjs). */
export function Licencas() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  const [vendo, setVendo] = useState(false);
  const abrir = () => { setVendo(true); if (!dados) void import("./licencas.json").then((m) => setDados(m.default as Dados)); };
  const grupos = new Map<number, string[]>();
  dados?.pecas.forEach((p) => { const nome = `${p.nome} ${p.versao}`.trim(); grupos.set(p.texto, [...(grupos.get(p.texto) ?? []), nome]); });
  return (
    <>
      <h3>{t.titulo}</h3>
      <p>{t.texto}</p>
      <div className="botoes"><Button className="botao" onPress={abrir}>{t.ver}</Button></div>
      <Janela titulo={t.titulo} aberta={vendo} aoFechar={() => setVendo(false)} larga>
        {!dados ? <p className="texto-suave" role="status">{t.abrindo}</p> : (
          <div className="ajuda-licencas">
            {[...grupos].map(([i, nomes]) => (
              <div key={i}>
                <Button className="linha" aria-expanded={aberta === i} onPress={() => setAberta(aberta === i ? null : i)}>
                  <span className="linha-txt"><span>{nomes.join(", ")}</span><small>{dados.pecas.find((p) => p.texto === i)?.licenca}</small></span>
                </Button>
                {aberta === i && <pre className="ajuda-detalhes" tabIndex={0}>{dados.textos[i]}</pre>}
              </div>
            ))}
          </div>
        )}
        <div className="janela-acoes"><Button className="botao" onPress={() => setVendo(false)}>{textos.comum.fechar}</Button></div>
      </Janela>
    </>
  );
}

import { BatteryLow } from "../icones";
import { useEffect, useState } from "react";
import { Button, Form } from "react-aria-components";
import { chaveDia, inicioDoDia } from "../agenda/datas";
import { api, type TarefaSugerida } from "../api";
import { useRecado } from "../app/Recado";
import { ATALHOS } from "../atalhos";
import { Aviso, Campo } from "../componentes/Campo";
import { Teclas } from "../componentes/Teclas";
import { useMudancas } from "../dados";
import { textos } from "../textos/pt-BR";
import { EnergiaAgora } from "./EnergiaAgora";
import { GastaRepoe, SinaisSobrecarga } from "./Contas";
import { KitSensorial } from "./Kit";
import { AjusteLembreteCorpo } from "./LembreteCorpo";
import { DiasPesados, SemanaEmSaldo } from "./Semana";
import { LevarParaTerapia } from "./Terapia";

const t = textos.energia;

export function PaginaEnergia({ aoLigarBaixa, aoAbrirProjeto }: { aoLigarBaixa: () => void; aoAbrirProjeto: (id: string) => void }) {
  const [sugeridas, setSugeridas] = useState<TarefaSugerida[]>([]);
  const [basicos, setBasicos] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const mudancas = useMudancas();
  const recado = useRecado();
  const hoje = inicioDoDia(new Date());

  useEffect(() => {
    api.tarefasSugeridas().then(setSugeridas, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudancas]);

  useEffect(() => {
    api.basicosDoDia(chaveDia(hoje)).then((bs) => setBasicos(bs.map((b) => b.texto).join("\n")), () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pagina">
      <h1>{t.titulo}</h1>
      <p className="pagina-intro">{t.intro}</p>
      <section className="cartao largura-leitura esticado">
        <EnergiaAgora esquerda comHora />
      </section>

      <div className="energia-dupla largura-leitura esticado">
        <SinaisSobrecarga aoLigarBaixa={aoLigarBaixa} />
        <section className="cartao energia-baixa" aria-labelledby="energia-baixa-titulo">
          <h2 id="energia-baixa-titulo">
            <BatteryLow aria-hidden="true" size="1em" className="energia-titulo-icone" /> {t.baixaEnergia}
          </h2>
          <p className="texto-suave">{t.baixaEnergiaExplicacao}</p>
          <div className="botoes">
            <Button className="botao principal energia-alvo" onPress={aoLigarBaixa}>
              {t.ligarBaixa}
            </Button>
            <Teclas combinacoes={ATALHOS.find((a) => a.acao === "alternarBaixaEnergia")?.teclas ?? []} />
          </div>
        </section>
      </div>

      <GastaRepoe />

      <div className="energia-dupla largura-leitura esticado">
        <SemanaEmSaldo />
        <DiasPesados />
      </div>

      <KitSensorial />

      <AjusteLembreteCorpo />

      <section className="cartao largura-leitura esticado" aria-labelledby="para-agora">
        <h2 id="para-agora">{t.leves}</h2>
        <p className="campo-ajuda">{t.levesExplicacao}</p>
        {sugeridas.length === 0 ? (
          <p className="texto-suave">{t.semTarefas}</p>
        ) : (
          <ul className="lista-simples sem-marcador">
            {sugeridas.slice(0, 8).map((s) => (
              <li key={s.id} className="linha-ajuste">
                <span className="quebra">
                  {s.titulo}
                  {s.peso && <span className="etiqueta-estado peso"> {t.pesos[s.peso]}</span>}
                </span>
                <Button className="link" onPress={() => aoAbrirProjeto(s.projetoId)}>{s.projeto}</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cartao largura-leitura esticado">
        <h2>{t.basicos}</h2>
        <Form
          className="formulario"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.definirBasicos(basicos.split("\n"));
              recado(t.basicosSalvos);
            } catch (err) {
              setErro(err instanceof Error ? err.message : String(err));
            }
          }}
        >
          <Campo rotulo={t.basicos} valor={basicos} aoMudar={setBasicos} multilinha descricao={t.basicosExplicacao} />
          <div className="botoes">
            <Button className="botao" type="submit">{t.salvarBasicos}</Button>
          </div>
        </Form>
      </section>

      <LevarParaTerapia />
      <Aviso>{erro}</Aviso>
    </div>
  );
}

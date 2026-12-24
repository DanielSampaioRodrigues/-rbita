// Gravando a aula e a pessoa foi para outra parte do Órbita: o aviso fica à vista, com o tempo
// e os botões de voltar e de parar.
import { useRecado } from "../../app/Recado";
import { textos } from "../../textos/pt-BR";
import { pararAula, useGravador, useGravandoFora } from "./gravador";
import { TempoGravando } from "./TempoGravando";

const t = textos.caderno.aula;

export function AulaFora({ aoIrAoCaderno }: { aoIrAoCaderno: (id: string) => void }) {
  const recado = useRecado();
  const fora = useGravandoFora(), g = useGravador();
  if (!fora || !g) return null;
  const { cadernoId, cadernoNome, fase } = g;
  const parar = () => void pararAula().then((a) => { if (a) recado(t.guardadaNo(cadernoNome)); });
  return (
    <div className="aula-fora" role="status">
      <span className={fase === "gravando" ? "aula-estado agora" : "aula-estado"}><i aria-hidden="true" /><span>{fase === "gravando" ? t.fora(cadernoNome) : t.foraPausada(cadernoNome)}</span> <TempoGravando /></span>
      <button type="button" onClick={() => aoIrAoCaderno(cadernoId)}>{t.irAoCaderno}</button>
      <button type="button" disabled={fase === "guardando" || fase === "pedindo"} onClick={parar}>{t.parar}</button>
    </div>
  );
}

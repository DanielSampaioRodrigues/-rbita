import { Interruptor } from "../componentes/Interruptor";
import { usePreferencias } from "../estado";
import { ligarCiclo, lojaCiclo } from "../saude/ligarCiclo";
import { textos } from "../textos/pt-BR";
import { useLoja } from "../valores";

const t = textos.energia;

/** Mostrar ou não, na roda do Hoje, a estimativa da energia que ainda vem. */
export function AjustesRoda() {
  const { prefs, mudar } = usePreferencias();
  return (
    <section className="cartao">
      <h2>{textos.secoes.inicio}</h2>
      <Interruptor rotulo={t.estimar} ligado={prefs.estimarEnergia} aoMudar={(estimarEnergia) => mudar({ estimarEnergia })} />
      <p className="campo-ajuda">{t.estimarAjuda}</p>
    </section>
  );
}

/** A aba Ciclo da Saúde: só para quem quer. Desligar esconde, não apaga. */
export function AjustesCiclo() {
  const { ligado } = useLoja(lojaCiclo);
  return (
    <section className="cartao">
      <h2>{textos.secoes.saude}</h2>
      <Interruptor rotulo={textos.saude.ciclo.ligar} ligado={!!ligado} aoMudar={ligarCiclo} />
      <p className="campo-ajuda">{textos.saude.ciclo.ligarAjuda}</p>
    </section>
  );
}

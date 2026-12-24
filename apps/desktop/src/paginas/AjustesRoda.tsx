import { Interruptor } from "../componentes/Interruptor";
import { usePreferencias } from "../estado";
import { textos } from "../textos/pt-BR";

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

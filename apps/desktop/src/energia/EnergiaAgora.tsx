import { useEffect, useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import { inicioDoDia, somarDias } from "../agenda/datas";
import { api, type RegistroEnergia } from "../api";
import { avisarMudanca, useMudancas } from "../dados";
import { amostraDoNivel } from "../hoje/roda";
import { textos } from "../textos/pt-BR";

const t = textos.energia;
const fmtHora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * "Energia agora: média", com cinco pedaços da roda, do mais fino ao mais grosso. Um toque
 * registra. O nome do nível fica sempre escrito, para não depender só do desenho.
 */
export function EnergiaAgora({ esquerda, comHora }: { esquerda?: boolean; comHora?: boolean }) {
  const [ultimo, setUltimo] = useState<RegistroEnergia | null>(null);
  const mudancas = useMudancas();

  useEffect(() => {
    const de = inicioDoDia(new Date());
    api.listarEnergia(de.getTime(), somarDias(de, 1).getTime()).then((rs) => setUltimo(rs[rs.length - 1] ?? null), () => {});
  }, [mudancas]);

  const registrar = async (nivel: number) => {
    setUltimo(await api.registrarEnergia(nivel, ""));
    avisarMudanca();
  };

  return (
    <div className={esquerda ? "energia-agora esquerda" : "energia-agora"}>
      <p id="pergunta-energia" aria-live="polite">{t.agora} <b>{ultimo ? t.niveis[ultimo.nivel - 1].toLowerCase() : t.toqueParaDizer}</b>
        {comHora && ultimo && <span className="texto-suave"> {t.marcadaAs(fmtHora.format(ultimo.momento))}</span>}</p>
      <ToggleButtonGroup aria-label={t.pergunta} selectionMode="single" selectedKeys={ultimo ? [String(ultimo.nivel)] : []} className="energia-niveis"
        onSelectionChange={(k) => { const v = [...k][0] ?? (ultimo ? String(ultimo.nivel) : undefined); if (v) void registrar(Number(v)); }}>
        {t.niveis.map((nome, i) => (
          <ToggleButton key={i} id={String(i + 1)} className="energia-nivel" aria-label={t.nivelFalado(nome, i + 1)}>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d={amostraDoNivel(i)} /></svg>
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

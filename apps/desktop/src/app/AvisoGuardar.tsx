import { useState } from "react";
import { Button } from "react-aria-components";
import { GuardarCopia } from "../componentes/GuardarCopia";
import { textos } from "../textos/pt-BR";
import { tentarGuardar, useFalhaAoGuardar } from "../web/guardar";

const t = textos.naoGuardou;
const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** O navegador não está conseguindo guardar: fica à vista em qualquer tela até voltar a guardar. */
export function AvisoGuardar() {
  const falha = useFalhaAoGuardar();
  const [copia, setCopia] = useState(false);
  const [tentando, setTentando] = useState(false);
  return (
    <>
      {falha && (
        <div className="aviso-guardar" role="alert">
          <p><strong>{t.titulo}</strong> {falha.motivo === "espaco" ? t.espaco : t.outro} {t.desde(hora.format(falha.desde))}</p>
          <div className="botoes">
            <Button className="botao principal" onPress={() => setCopia(true)}>{t.copia}</Button>
            <Button className="botao" isDisabled={tentando} onPress={() => { setTentando(true); void tentarGuardar().finally(() => setTentando(false)); }}>{t.tentar}</Button>
          </div>
        </div>
      )}
      <GuardarCopia aberta={copia} aoFechar={() => setCopia(false)} />
    </>
  );
}

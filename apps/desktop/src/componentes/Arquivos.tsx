import { useState } from "react";
import { Button } from "react-aria-components";
import { api, escolherArquivoParaAnexar } from "../api";
import { Paperclip, X } from "../icones";
import { AnexosDoItem } from "../relacoes/Relacoes";
import { textos } from "../textos/pt-BR";

const t = textos.saude.exames.form;
const nomeDe = (caminho: string) => caminho.split(/[\\/]/).pop() || caminho;

/**
 * Os arquivos de uma ficha. Se ela já existe, são os anexos dela; se ainda é nova, a pessoa
 * escolhe agora e eles entram quando ela salvar (`anexarNovos`).
 */
export function Arquivos({ id, novos, aoMudar, rotulo = t.arquivos }: { id: string; novos: string[]; aoMudar: (novos: string[]) => void; rotulo?: string }) {
  const [ocupado, setOcupado] = useState(false);
  if (id) return <AnexosDoItem id={id} />;
  const escolher = async () => {
    setOcupado(true);
    try {
      const c = await escolherArquivoParaAnexar();
      if (c) aoMudar([...novos, c]);
    } finally { setOcupado(false); }
  };
  return (
    <div className="campo">
      <span className="campo-rotulo">{rotulo}</span>
      {novos.length > 0 && (
        <ul className="lista-simples sem-marcador">
          {novos.map((c) => (
            <li key={c} className="linha">
              <span className="linha-txt">{nomeDe(c)}</span>
              <Button className="botao-icone" onPress={() => aoMudar(novos.filter((x) => x !== c))} aria-label={t.tirarArquivo(nomeDe(c))}><X aria-hidden="true" size="1em" /></Button>
            </li>
          ))}
        </ul>
      )}
      <div className="botoes"><Button className="botao pequeno com-icone" isDisabled={ocupado} onPress={() => void escolher()}><Paperclip aria-hidden="true" size="1em" /> {t.porArquivo}</Button></div>
    </div>
  );
}

/** Prende à ficha recém-criada os arquivos escolhidos antes de salvar. */
export async function anexarNovos(id: string, novos: string[]): Promise<void> {
  for (const c of novos) await api.anexarArquivo(id, c);
}

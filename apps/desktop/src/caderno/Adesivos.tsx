// Adesivos: primeiro os da pessoa (o que ela guardou com "Guardar como adesivo meu" e as imagens
// que trouxe do aparelho), depois os que vêm prontos. Os dela ficam na biblioteca, que vale para
// todos os cadernos e vai na sincronização.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Cena } from "@orbita/caderno";
import { api } from "../api";
import { useRecado } from "../app/Recado";
import { textos } from "../textos/pt-BR";
import { cenaDoItem, cenaParaGuardar, guardarNaBiblioteca, lerItemBiblioteca, useBiblioteca, type DadosBiblioteca, type ItemBiblioteca } from "./biblioteca";
import { ADESIVOS, urlAdesivo } from "./galeria";
import { LinhaBalao } from "./Margem";

const t = textos.caderno.adesivos;
const MAIOR = 1024;

/** A imagem redesenhada num tamanho que não pesa: sai sem script (SVG) e sem dados escondidos (foto). */
async function paraAdesivo(f: File): Promise<{ base64: string; w: number; h: number }> {
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    await new Promise<void>((ok, ruim) => { img.onload = () => ok(); img.onerror = () => ruim(new Error(t.naoAbre)); img.src = url; });
    const w0 = img.naturalWidth || 512, h0 = img.naturalHeight || 512, k = Math.min(1, MAIOR / Math.max(w0, h0));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { base64: c.toDataURL("image/png").split(",")[1] ?? "", w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}

export function AdesivosPainel({ dono, aoInserir, aoUsar, aoArrumar, previa }: {
  /** A página que guarda a imagem no cofre. */
  dono: string;
  aoInserir: (id: string) => void;
  aoUsar: (item: ItemBiblioteca, dados: DadosBiblioteca) => void;
  /** Abre a biblioteca, onde dá para mudar o nome e apagar. */
  aoArrumar: () => void;
  previa: (item: ItemBiblioteca, dados: DadosBiblioteca, cena: Cena, largura: number) => ReactNode;
}) {
  const recado = useRecado();
  const meus = useBiblioteca().filter((i) => i.tipo === "objetos");
  const [dados, setDados] = useState<Record<string, DadosBiblioteca | null>>({});
  const arquivo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let vivo = true;
    for (const i of meus) if (!(i.id in dados)) void lerItemBiblioteca(i.id).then((d) => { if (vivo) setDados((m) => ({ ...m, [i.id]: d })); });
    return () => { vivo = false; };
  }, [meus, dados]);
  const trazer = async (lista: File[]) => {
    for (const f of lista) {
      try {
        const { base64, w, h } = await paraAdesivo(f);
        const nome = f.name.replace(/\.[^.]+$/, "") || t.semNome;
        const anexo = await api.anexarBytes(dono, `${nome}.png`, base64);
        const k = 170 / Math.max(w, h), largura = Math.round(w * k), altura = Math.round(h * k);
        await guardarNaBiblioteca(nome, "objetos", { cena: cenaParaGuardar({ elementos: [{ tipo: "imagem", id: crypto.randomUUID(), x: 0, y: 0, largura, altura, anexoId: anexo.id }] }), largura, altura });
      } catch (e) { recado(e instanceof Error ? e.message : String(e)); }
    }
  };
  return (
    <div className="caderno-adesivos">
      <section className="caderno-adesivos-grupo" aria-label={t.meus}>
        <h3>{t.meus}</h3>
        {!meus.length && <p className="texto-suave">{t.meusVazio}</p>}
        {meus.length > 0 && (
          <div className="caderno-adesivos-grade">
            {meus.map((i) => {
              const d = dados[i.id], cena = cenaDoItem(d ?? null);
              return (
                <button key={i.id} type="button" className="caderno-adesivo meu" disabled={!d || !cena} aria-label={i.nome} title={i.nome} onClick={() => { if (d) aoUsar(i, d); }}>
                  {d && cena && previa(i, d, cena, 50)}
                </button>
              );
            })}
          </div>
        )}
        <div className="cad-lista">
          <LinhaBalao desenho="imagem" nome={t.trazer} ajuda={t.trazerAjuda} aoTocar={() => arquivo.current?.click()} />
          {meus.length > 0 && <LinhaBalao desenho="livros" nome={t.arrumar} aoTocar={aoArrumar} />}
        </div>
        <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={(e) => { const l = Array.from(e.target.files ?? []); e.target.value = ""; if (l.length) void trazer(l); }} />
      </section>
      {ADESIVOS.map((g) => (
        <section key={g.grupo} className="caderno-adesivos-grupo" aria-label={g.grupo}>
          <h3>{g.grupo}</h3>
          <div className="caderno-adesivos-grade">
            {g.itens.map((a) => (
              <button key={a.id} type="button" className="caderno-adesivo" onClick={() => aoInserir(a.id)} aria-label={a.nome} title={a.nome}>
                <img src={urlAdesivo(a.id)} alt="" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

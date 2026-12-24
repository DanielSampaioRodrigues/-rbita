// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { guardarPendencias, registrarPendencia, useGuardarAoSair } from "./pendencias";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("o que ainda espera para gravar", () => {
  it("grava em duas voltas: um texto que entrega para quem grava não fica de fora", async () => {
    let texto: string | null = "novo", noCaderno: string | null = null;
    const gravado: string[] = [];
    // De propósito na ordem ruim: quem grava está antes de quem entrega.
    const tirar = [
      registrarPendencia(() => { if (noCaderno) { gravado.push(noCaderno); noCaderno = null; } }),
      registrarPendencia(() => { if (texto) { noCaderno = texto; texto = null; } }),
    ];
    await guardarPendencias();
    expect(gravado).toEqual(["novo"]);
    tirar.forEach((f) => f());
  });

  it("uma tela que falha não impede as outras, e espera quem demora", async () => {
    const fim = vi.fn();
    const tirar = [
      registrarPendencia(() => { throw new Error("falhou"); }),
      registrarPendencia(async () => { await new Promise((ok) => setTimeout(ok, 5)); fim(); }),
    ];
    await guardarPendencias();
    expect(fim).toHaveBeenCalled();
    tirar.forEach((f) => f());
  });

  it("a tela grava ao sair dela, ao esconder a página e quando o mouse sai, sempre com o mais novo", () => {
    const visto: number[] = [];
    const Tela = ({ n }: { n: number }) => { useGuardarAoSair(() => visto.push(n)); return null; };
    const raiz = createRoot(document.createElement("div"));
    act(() => raiz.render(<Tela n={1} />));
    act(() => raiz.render(<Tela n={2} />));
    window.dispatchEvent(new Event("pagehide"));
    expect(new Set(visto)).toEqual(new Set([2]));
    visto.length = 0;
    document.documentElement.dispatchEvent(new Event("mouseleave"));
    expect(visto.length).toBeGreaterThan(0);
    visto.length = 0;
    act(() => raiz.unmount());
    expect(visto).toEqual([2]);
    window.dispatchEvent(new Event("pagehide"));
    expect(visto).toEqual([2]);
  });
});

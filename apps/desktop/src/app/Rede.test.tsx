// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { problemas } from "./problemas";
import { Rede } from "./Rede";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let quebrada = true;
function Tela() { if (quebrada) throw new Error("defeito em \"meu diário\""); return <p>tudo bem</p>; }
function montar(el: React.ReactNode) { const div = document.createElement("div"); document.body.append(div); const raiz = createRoot(div, { onCaughtError: () => {} }); act(() => raiz.render(el)); return div; }
afterEach(() => { document.body.innerHTML = ""; quebrada = true; vi.restoreAllMocks(); });

it("a tela que quebra é trocada por um aviso, e o resto continua", () => {
  const div = montar(<div><nav>barra</nav><Rede tipo="tela" onde="Agenda"><Tela /></Rede></div>);
  expect(div.textContent).toContain("barra");
  expect(div.textContent).toContain("Esta tela parou");
  expect(problemas().at(-1)).toMatchObject({ onde: "Agenda", mensagem: "defeito em “…”" });
});
it("abrir de novo volta ao normal quando o defeito passou", () => {
  const div = montar(<Rede tipo="tela" onde="Agenda"><Tela /></Rede>);
  quebrada = false;
  const botao = [...div.querySelectorAll("button")].find((b) => b.textContent === "Abrir de novo")!;
  act(() => botao.click());
  expect(div.textContent).toBe("tudo bem");
});
it("uma parte pequena que quebra vira só um aviso com o nome dela", () => {
  const div = montar(<Rede tipo="parte" onde="Lembretes de remédio"><Tela /></Rede>);
  expect(div.textContent).toContain("Lembretes de remédio");
});

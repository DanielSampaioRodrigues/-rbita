// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const abrir = vi.hoisted(() => vi.fn(async (_url: string) => undefined as void));
vi.mock("../api", () => ({ api: { abrirEndereco: abrir } }));
import { cuidarDosLinks } from "./abrirLink";

let parar = () => {};
beforeEach(() => { abrir.mockClear(); parar = cuidarDosLinks(); });
afterEach(() => { parar(); document.body.innerHTML = ""; });

const clicar = (html: string, opcoes: MouseEventInit = {}) => {
  document.body.innerHTML = html;
  const ev = new MouseEvent("click", { bubbles: true, cancelable: true, ...opcoes });
  document.querySelector("a b")!.dispatchEvent(ev);
  return ev;
};

test("link num texto abre no navegador e a tela não sai do lugar", () => {
  const ev = clicar('<p><a href="https://exemplo.com/a"><b>site</b></a></p>');
  expect(abrir).toHaveBeenCalledWith("https://exemplo.com/a");
  expect(ev.defaultPrevented).toBe(true);
});

test("onde se escreve, só com Ctrl", () => {
  const html = '<div><a href="https://exemplo.com/a"><b>site</b></a></div>';
  // O jsdom não sabe o que é editável: diz-se à mão.
  Object.defineProperty(HTMLAnchorElement.prototype, "isContentEditable", { configurable: true, get: () => true });
  try {
    clicar(html);
    expect(abrir).not.toHaveBeenCalled();
    clicar(html, { ctrlKey: true });
    expect(abrir).toHaveBeenCalledTimes(1);
  } finally {
    delete (HTMLAnchorElement.prototype as { isContentEditable?: boolean }).isContentEditable;
  }
});

test("arquivo baixado e link de dentro da página seguem o caminho deles", () => {
  expect(clicar('<a href="blob:x"><b>baixar</b></a>').defaultPrevented).toBe(false);
  expect(clicar('<a href="#nota"><b>nota</b></a>').defaultPrevented).toBe(false);
  expect(abrir).not.toHaveBeenCalled();
});

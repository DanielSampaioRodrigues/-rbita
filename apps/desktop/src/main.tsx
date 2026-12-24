import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "@fontsource-variable/lexend/wght.css";
import "./fontes/opendyslexic/opendyslexic.css";
import { MODO_WEB } from "./api";
import { PortaoDeAba } from "./web/PortaoDeAba";
import { conferirVez } from "./web/umaAba";
import { aplicarAparencia } from "./aparencia";
import { cuidarDosLinks } from "./app/abrirLink";
import { App } from "./app/App";
import { vigiarProblemas } from "./app/problemas";
import { Rede } from "./app/Rede";
import { ProvedorPreferencias } from "./estado";
import { carregar } from "./preferencias";
import "./estilos/base.css";
import "./estilos/componentes.css";
import "./estilos/moldura.css";
import "./estilos/paginas.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "@fontsource/alegreya-sans/latin-700.css";
import "./estilos/ceu.css";
import "./estilos/ceu-geral.css";
import "./estilos/ceu-vida.css";
import "./estilos/ceu-estudos.css";
import "./estilos/ceu-caderno.css";
import "./estilos/ceu-projetos.css";
import "./estilos/alto-contraste.css";

// Aplica a aparência antes do primeiro desenho, para a tela não piscar com outras cores.
aplicarAparencia(carregar());
vigiarProblemas();
cuidarDosLinks();

// Uma aba de cada vez: duas abas gravando o mesmo banco apagariam uma o que a outra escreveu.
if (MODO_WEB) void conferirVez();

// Versão de navegador (iPad): guarda os arquivos do app para abrir sem internet
// e para nunca trocar de versão sem a pessoa aceitar (ver web-publico/sw.js).
if (MODO_WEB && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("./sw.js").catch((e) => console.error("Órbita: service worker", e));
}

// No app instalado, F5 e Ctrl+R recarregariam a janela como num navegador.
if (import.meta.env.PROD) {
  window.addEventListener("keydown", (e) => {
    const recarregar = e.key === "F5" || ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R"));
    if (recarregar) e.preventDefault();
  });
}

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <Rede tipo="geral" onde="Órbita">
      <ProvedorPreferencias>
        {MODO_WEB ? <PortaoDeAba><App /></PortaoDeAba> : <App />}
      </ProvedorPreferencias>
    </Rede>
  </StrictMode>,
);

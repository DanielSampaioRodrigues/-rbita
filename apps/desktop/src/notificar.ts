import { invoke } from "@tauri-apps/api/core";
import { noApp } from "./api";

/** Notificação do sistema, sempre sem som. Falhas são ignoradas: o aviso dentro do app continua. */
export async function notificar(titulo: string, corpo: string): Promise<void> {
  if (!noApp) return;
  // Quem envia é a parte nativa: o Órbita da loja usa a identidade do pacote (src-tauri/src/pacote.rs).
  await invoke("avisar", { titulo, corpo }).catch(() => {});
}

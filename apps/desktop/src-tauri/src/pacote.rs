//! O Órbita que vem da loja da Microsoft (pacote MSIX).
//!
//! É o mesmo programa do instalador; o que muda é descoberto ao abrir:
//!
//! - **Dados.** O Windows desvia para uma pasta escondida do pacote tudo o que um
//!   programa da loja cria em AppData, e apaga essa pasta ao desinstalar. Para ninguém
//!   perder a vida inteira por desinstalar, os dados ficam na pasta do usuário
//!   (`.orbita`), como no instalador, onde desinstalar também não apaga nada.
//!   Quem quer apagar usa "Apagar tudo deste aparelho".
//! - **Quem já usava o do instalador** traz os dados junto, uma vez só. É uma cópia:
//!   os de antes ficam onde estão.
//! - **Atualização.** Quem atualiza é a loja; o atualizador próprio nem é ligado.
//! - **Avisos do Windows** saem com a identidade do pacote.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;

/// O que aconteceu com os dados do Órbita do instalador ao abrir o da loja.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Vinda {
    /// Não havia o que trazer (ou já tinha vindo antes).
    Nada,
    Veio,
    /// Havia dados, mas a cópia falhou. Eles continuam onde estavam.
    Falhou,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Instalacao {
    /// Veio da loja da Microsoft.
    pub loja: bool,
    pub dados: Vinda,
}

#[tauri::command]
pub fn instalacao(i: tauri::State<'_, Instalacao>) -> Instalacao {
    *i
}

/// Aviso do sistema (compromisso, remédio, foco).
#[tauri::command]
pub async fn avisar(app: tauri::AppHandle, titulo: String, corpo: String) {
    mostrar_aviso(&app, &titulo, &corpo);
}

/// O programa está rodando de dentro do pacote da loja?
#[cfg(windows)]
pub fn da_loja() -> bool {
    use std::sync::OnceLock;
    static LOJA: OnceLock<bool> = OnceLock::new();
    // Fora de um pacote, o Windows responde com erro.
    *LOJA.get_or_init(|| windows::ApplicationModel::Package::Current().and_then(|p| p.Id()).is_ok())
}

#[cfg(not(windows))]
pub fn da_loja() -> bool {
    false
}

/// Falha em silêncio: o aviso dentro do Órbita continua aparecendo.
pub fn mostrar_aviso(app: &tauri::AppHandle, titulo: &str, corpo: &str) {
    #[cfg(windows)]
    if da_loja() {
        if let Err(e) = aviso_do_pacote(titulo, corpo) {
            eprintln!("aviso do Windows: {e}");
        }
        return;
    }
    use tauri_plugin_notification::NotificationExt;
    let _ = app.notification().builder().title(titulo).body(corpo).show();
}

/// Sem som, como todo aviso do Órbita (princípio 2).
#[cfg(windows)]
fn aviso_do_pacote(titulo: &str, corpo: &str) -> windows::core::Result<()> {
    use windows::core::HSTRING;
    use windows::Data::Xml::Dom::XmlDocument;
    use windows::UI::Notifications::{ToastNotification, ToastNotificationManager};
    let xml = XmlDocument::new()?;
    xml.LoadXml(&HSTRING::from(xml_do_aviso(titulo, corpo)))?;
    ToastNotificationManager::CreateToastNotifier()?.Show(&ToastNotification::CreateToastNotification(&xml)?)
}

#[cfg_attr(not(windows), allow(dead_code))]
fn xml_do_aviso(titulo: &str, corpo: &str) -> String {
    format!(
        "<toast><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual><audio silent=\"true\"/></toast>",
        para_xml(titulo),
        para_xml(corpo)
    )
}

/// Texto da pessoa dentro do XML: escapa os sinais e tira o que o XML não aceita
/// (um caractere de controle colado no título derrubaria o aviso).
fn para_xml(texto: &str) -> String {
    let mut saida = String::with_capacity(texto.len());
    for c in texto.chars() {
        match c {
            '&' => saida.push_str("&amp;"),
            '<' => saida.push_str("&lt;"),
            '>' => saida.push_str("&gt;"),
            '"' => saida.push_str("&quot;"),
            '\'' => saida.push_str("&apos;"),
            '\n' | '\t' => saida.push(' '),
            c if c.is_control() || matches!(c, '\u{FFFE}' | '\u{FFFF}') => {}
            c => saida.push(c),
        }
    }
    saida
}

/// Onde ficam os dados. No instalador, a pasta de sempre. Na loja, a do usuário.
pub fn pasta_dos_dados(de_sempre: PathBuf, do_usuario: Option<PathBuf>) -> PathBuf {
    match do_usuario {
        Some(casa) if da_loja() => casa.join(".orbita"),
        _ => de_sempre,
    }
}

/// Cria a pasta dos dados da loja, escondida, para ninguém apagar pensando que é lixo.
#[cfg(windows)]
pub fn preparar_pasta(pasta: &Path) {
    use windows::core::HSTRING;
    use windows::Win32::Storage::FileSystem::{SetFileAttributesW, FILE_ATTRIBUTE_HIDDEN};
    if da_loja() && fs::create_dir_all(pasta).is_ok() {
        let _ = unsafe { SetFileAttributesW(&HSTRING::from(pasta.as_os_str()), FILE_ATTRIBUTE_HIDDEN) };
    }
}

#[cfg(not(windows))]
pub fn preparar_pasta(_pasta: &Path) {}

/// Pasta da janela (cache do navegador embutido). Na loja ela é só do pacote: se os dois
/// Órbitas usassem a mesma, metade dos arquivos ficaria em cada lugar.
#[cfg(windows)]
pub fn pasta_da_janela() -> Option<PathBuf> {
    if !da_loja() {
        return None;
    }
    let pasta = windows::Storage::ApplicationData::Current().and_then(|d| d.LocalCacheFolder()).and_then(|p| p.Path()).ok()?;
    Some(PathBuf::from(pasta.to_os_string()).join("janela"))
}

#[cfg(not(windows))]
pub fn pasta_da_janela() -> Option<PathBuf> {
    None
}

/// Cópias temporárias para abrir um anexo em outro programa. Na loja, a pasta temporária
/// comum é desviada, e o outro programa não acharia o arquivo.
pub fn pasta_temporaria() -> PathBuf {
    if da_loja() {
        if let Some(casa) = std::env::var_os("USERPROFILE") {
            return PathBuf::from(casa).join(".orbita").join("temporario");
        }
    }
    std::env::temp_dir()
}

/// Traz os dados do Órbita do instalador para o da loja, se este ainda não tem nada.
/// Copia para uma pasta à parte e só troca o nome no fim: ou vem tudo, ou não vem nada.
pub fn trazer_dados(origem: &Path, destino: &Path) -> Vinda {
    if destino.join("cofre.json").exists() || !origem.join("cofre.json").exists() {
        return Vinda::Nada;
    }
    match copiar_para(origem, destino) {
        Ok(()) => Vinda::Veio,
        Err(e) => {
            eprintln!("não deu para trazer os dados do outro Órbita: {e}");
            Vinda::Falhou
        }
    }
}

fn copiar_para(origem: &Path, destino: &Path) -> io::Result<()> {
    let nome = destino.file_name().and_then(|n| n.to_str()).unwrap_or("orbita");
    let vindo = destino.with_file_name(format!("{nome}-vindo"));
    if vindo.exists() {
        // Sobra de uma cópia que parou no meio.
        fs::remove_dir_all(&vindo)?;
    }
    let copia = copiar_pasta(origem, &vindo).and_then(|()| {
        if destino.exists() {
            // Existe sem cofre (só ajustes da janela): dá lugar aos dados de verdade.
            fs::remove_dir_all(destino)?;
        }
        fs::rename(&vindo, destino)
    });
    if copia.is_err() {
        let _ = fs::remove_dir_all(&vindo);
    }
    copia
}

fn copiar_pasta(origem: &Path, destino: &Path) -> io::Result<()> {
    fs::create_dir_all(destino)?;
    for entrada in fs::read_dir(origem)? {
        let entrada = entrada?;
        let (de, para) = (entrada.path(), destino.join(entrada.file_name()));
        let tipo = entrada.file_type()?;
        if tipo.is_dir() {
            copiar_pasta(&de, &para)?;
        } else if tipo.is_file() {
            // Os modelos de voz são grandes e nunca mudam: o mesmo arquivo serve aos dois,
            // sem ocupar o dobro. O resto é cópia de verdade.
            let modelo = de.extension().is_some_and(|e| e == "bin");
            if !(modelo && fs::hard_link(&de, &para).is_ok()) {
                fs::copy(&de, &para)?;
            }
        }
    }
    Ok(())
}

/// Sem o WebView2 (peça gratuita da Microsoft que desenha a tela), o Órbita fecharia sem
/// dizer nada. Aqui ele explica e oferece a página para baixar. `false`: não dá para abrir.
#[cfg(windows)]
pub fn conferir_webview() -> bool {
    use windows::core::{w, HSTRING, PCWSTR};
    use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, IDYES, MB_ICONINFORMATION, MB_YESNO};
    if tauri::webview_version().is_ok() {
        return true;
    }
    let texto = HSTRING::from("Falta uma peça do Windows para o Órbita abrir: o WebView2, gratuito e da própria Microsoft.\n\nQuer abrir a página para baixar? Depois de instalar, abra o Órbita de novo.");
    let resposta = unsafe { MessageBoxW(None, PCWSTR(texto.as_ptr()), w!("Órbita"), MB_YESNO | MB_ICONINFORMATION) };
    if resposta == IDYES {
        let _ = tauri_plugin_opener::open_url("https://developer.microsoft.com/microsoft-edge/webview2/consumer/", None::<&str>);
    }
    false
}

#[cfg(not(windows))]
pub fn conferir_webview() -> bool {
    true
}

#[cfg(test)]
mod testes {
    use super::*;

    fn pasta_com(arquivos: &[(&str, &str)]) -> tempfile::TempDir {
        let d = tempfile::tempdir().unwrap();
        for (nome, texto) in arquivos {
            let c = d.path().join(nome);
            fs::create_dir_all(c.parent().unwrap()).unwrap();
            fs::write(c, texto).unwrap();
        }
        d
    }

    #[test]
    fn traz_tudo_uma_vez_e_deixa_os_de_antes() {
        let antes = pasta_com(&[("cofre.json", "cofre"), ("orbita.db", "dados"), ("orbita.db-journal", "meio"), ("modelos-de-voz/pequeno.bin", "voz")]);
        let casa = tempfile::tempdir().unwrap();
        let destino = casa.path().join(".orbita");
        assert_eq!(trazer_dados(antes.path(), &destino), Vinda::Veio);
        for (nome, texto) in [("cofre.json", "cofre"), ("orbita.db", "dados"), ("orbita.db-journal", "meio"), ("modelos-de-voz/pequeno.bin", "voz")] {
            assert_eq!(fs::read_to_string(destino.join(nome)).unwrap(), texto);
            assert!(antes.path().join(nome).exists(), "{nome} sumiu da pasta de antes");
        }
        // Mexer no novo não mexe no antigo, e abrir de novo não traz por cima.
        fs::write(destino.join("orbita.db"), "dados novos").unwrap();
        assert_eq!(fs::read_to_string(antes.path().join("orbita.db")).unwrap(), "dados");
        assert_eq!(trazer_dados(antes.path(), &destino), Vinda::Nada);
        assert_eq!(fs::read_to_string(destino.join("orbita.db")).unwrap(), "dados novos");
    }

    #[test]
    fn sem_cofre_antigo_nao_faz_nada() {
        let antes = pasta_com(&[("janela.json", "{}")]);
        let casa = tempfile::tempdir().unwrap();
        let destino = casa.path().join(".orbita");
        assert_eq!(trazer_dados(antes.path(), &destino), Vinda::Nada);
        assert!(!destino.exists());
    }

    #[test]
    fn copia_que_parou_no_meio_recomeca() {
        let antes = pasta_com(&[("cofre.json", "cofre"), ("orbita.db", "dados")]);
        let casa = pasta_com(&[(".orbita-vindo/orbita.db", "pela met"), (".orbita/janela.json", "{}")]);
        let destino = casa.path().join(".orbita");
        assert_eq!(trazer_dados(antes.path(), &destino), Vinda::Veio);
        assert_eq!(fs::read_to_string(destino.join("orbita.db")).unwrap(), "dados");
        assert!(!casa.path().join(".orbita-vindo").exists());
    }

    #[test]
    fn aviso_com_sinais_nao_quebra_o_xml() {
        let x = xml_do_aviso("Dentista <às 3> & \"retorno\"", "linha 1\nlinha 2\u{0007}");
        assert!(x.contains("Dentista &lt;às 3&gt; &amp; &quot;retorno&quot;"));
        assert!(x.contains("linha 1 linha 2<"));
    }
}

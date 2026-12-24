mod backup;
mod portatil;
mod bandeja;
mod banco;
mod cofre;
mod comandos;
mod ditado;
mod erro;
mod fontes;
mod hello;
mod ia;
mod nuvem;
mod pacote;

use std::sync::Arc;

use tauri::{Emitter, Manager, WindowEvent};

use cofre::aparelho::GuardaDoSistema;
use cofre::Cofre;
use comandos::Estado;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if !pacote::conferir_webview() {
        return;
    }
    let construtor = tauri::Builder::default();
    // Um Órbita por vez, e antes de tudo: duas janelas do mesmo cofre gravariam uma
    // por cima da outra. Quem abre de novo recebe a janela que já estava aberta
    // (mesmo escondida perto do relógio).
    #[cfg(desktop)]
    let construtor = construtor.plugin(tauri_plugin_single_instance::init(|app, _argumentos, _pasta| {
        bandeja::mostrar_janela(app);
    }));
    construtor
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // Atualização dentro do app: só procura e instala quando a pessoa manda.
            // No Órbita da loja, quem atualiza é a loja.
            #[cfg(desktop)]
            if !pacote::da_loja() {
                app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
                app.handle().plugin(tauri_plugin_process::init())?;
            }
            let de_sempre = app.path().app_data_dir()?;
            let pasta = pacote::pasta_dos_dados(de_sempre.clone(), app.path().home_dir().ok());
            let dados = if pasta == de_sempre { pacote::Vinda::Nada } else { pacote::trazer_dados(&de_sempre, &pasta) };
            pacote::preparar_pasta(&pasta);
            app.manage(pacote::Instalacao { loja: pacote::da_loja(), dados });
            // Cópias temporárias de anexos abertos da última vez: apagadas.
            let _ = std::fs::remove_dir_all(comandos::pasta_temporaria_anexos());
            let guarda = Arc::new(GuardaDoSistema { servico: app.config().identifier.clone() });
            app.manage(ditado::Ditado::new(pasta.join("modelos-de-voz")));
            app.manage(bandeja::Bandeja::new(&pasta));
            app.manage(Estado::new(Cofre::new(pasta, guarda)));
            // A janela nasce aqui (e não sozinha, pelo tauri.conf.json) para a pasta dela
            // poder ser outra no Órbita da loja.
            let config = app.config().app.windows.first().expect("falta a janela no tauri.conf.json").clone();
            // A janela nunca sai do Órbita: um site abre no navegador do computador (abrir_endereco).
            let mut janela = tauri::WebviewWindowBuilder::from_config(app.handle(), &config)?.on_navigation(endereco_do_app);
            if let Some(t) = app.state::<bandeja::Bandeja>().tamanho() {
                janela = janela.inner_size(t.largura, t.altura).maximized(t.maximizada);
            }
            if let Some(p) = pacote::pasta_da_janela() {
                janela = janela.data_directory(p);
            }
            janela.build()?;
            #[cfg(desktop)]
            {
                registrar_captura_global(app);
                bandeja::iniciar(app.handle());
            }
            Ok(())
        })
        // Ao fechar a janela: com a bandeja ligada, só esconde (avisando na primeira
        // vez); sem ela, fecha, fazendo antes o backup automático do dia, se ligado.
        .on_window_event(|janela, evento| {
            if let WindowEvent::CloseRequested { api, .. } = evento {
                let app = janela.app_handle();
                app.state::<bandeja::Bandeja>().lembrar_tamanho(janela);
                if app.state::<bandeja::Bandeja>().ligada() && app.tray_by_id("principal").is_some() {
                    api.prevent_close();
                    let _ = janela.hide();
                    if app.state::<bandeja::Bandeja>().primeiro_aviso() {
                        pacote::mostrar_aviso(
                            app,
                            "O Órbita continua aberto",
                            "Ele fica no ícone perto do relógio. Para sair de vez, clique no ícone com o botão direito e escolha Sair.",
                        );
                    }
                } else {
                    janela.state::<Estado>().backup_automatico_se_preciso(false);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            pacote::instalacao,
            pacote::avisar,
            comandos::situacao,
            comandos::criar_cofre,
            comandos::abrir_com_senha,
            comandos::abrir_com_pin,
            comandos::abrir_direto,
            comandos::hello_disponivel,
            comandos::abrir_com_hello,
            comandos::conferir_palavras,
            comandos::recuperar,
            comandos::ler_arquivo_recuperacao,
            comandos::gravar_arquivo_recuperacao,
            comandos::ver_palavras,
            comandos::definir_senha,
            comandos::abrir_com_palavras,
            comandos::nuvem_disponivel,
            comandos::nuvem_situacao,
            comandos::nuvem_conectar,
            comandos::nuvem_enviar,
            comandos::nuvem_desconectar,
            comandos::nuvem_buscar_para_recuperar,
            comandos::nuvem_concluir_recuperacao,
            comandos::nuvem_token_google,
            comandos::mudar_modo,
            comandos::bloquear,
            comandos::apagar_tudo,
            comandos::fazer_backup,
            comandos::exportar_texto,
            comandos::listar_fontes_sistema,
            comandos::exportar_arquivo,
            comandos::info_backup,
            comandos::restaurar_backup,
            comandos::situacao_backup,
            comandos::definir_backup_automatico,
            comandos::listar_ideias,
            comandos::criar_ideia,
            comandos::editar_ideia,
            comandos::ideia_para_projeto,
            comandos::excluir_item,
            comandos::listar_projetos,
            comandos::obter_projeto,
            comandos::criar_projeto,
            comandos::renomear,
            comandos::mudar_estado_projeto,
            comandos::definir_revisao_projeto,
            comandos::marcar_projeto_revisado,
            comandos::salvar_anotacoes_projeto,
            comandos::salvar_onde_parei,
            comandos::limite_projetos,
            comandos::definir_limite_projetos,
            comandos::listar_tarefas,
            comandos::criar_tarefa,
            comandos::mudar_estado_tarefa,
            comandos::mover_tarefa,
            comandos::listar_eventos,
            comandos::salvar_evento,
            comandos::pular_data_evento,
            comandos::excluir_evento,
            comandos::listar_rotinas,
            comandos::criar_rotina,
            comandos::salvar_passo,
            comandos::registrar_energia,
            comandos::listar_energia,
            comandos::valor_ler,
            comandos::valor_gravar,
            comandos::valor_apagar,
            comandos::basicos_do_dia,
            comandos::definir_basicos,
            comandos::marcar_basico,
            comandos::tarefas_sugeridas,
            comandos::definir_peso_tarefa,
            comandos::gravar_arquivo_tema,
            comandos::definir_datas_projeto,
            comandos::definir_prazo_tarefa,
            comandos::listar_prazos,
            comandos::estado_ia,
            comandos::salvar_provedor_ia,
            comandos::remover_provedor_ia,
            comandos::definir_funcao_ia,
            comandos::bloquear_sensivel_ia,
            comandos::testar_provedor_ia,
            comandos::memoria_do_computador,
            comandos::planejar_com_ia,
            comandos::organizar_texto_ia,
            comandos::ajustar_organizacao_ia,
            comandos::revisar_texto_ia,
            comandos::ia_caderno,
            comandos::conferir_escrita_ia,
            comandos::ia_caderno_agir,
            comandos::ia_fontes,
            comandos::ler_foto_ia,
            comandos::mexer_documento_ia,
            comandos::conector_google_situacao,
            comandos::conector_google_entrar,
            comandos::conector_google_token,
            comandos::conector_google_sair,
            comandos::zotero_local,
            comandos::baixar_imagem,
            comandos::abrir_endereco,
            comandos::ditado_estado,
            comandos::ditado_baixar,
            comandos::ditado_cancelar_download,
            comandos::ditado_remover,
            comandos::ditado_comecar,
            comandos::ditado_parar,
            comandos::ditado_descartar,
            comandos::transcrever_som,
            comandos::bandeja_ligada,
            comandos::salvar_nota_ideia,
            comandos::definir_cor_ideia,
            comandos::listar_etiquetas,
            comandos::criar_etiqueta,
            comandos::editar_etiqueta,
            comandos::excluir_etiqueta,
            comandos::definir_etiquetas_item,
            comandos::ligar_itens,
            comandos::itens_ligados,
            comandos::listar_anexos,
            comandos::anexar_arquivo,
            comandos::anexar_link,
            comandos::imagem_anexo,
            comandos::abrir_anexo,
            comandos::salvar_anexo,
            comandos::excluir_anexo,
            comandos::gerar_tema_ia,
            comandos::desenhar_icones_ia,
            comandos::modelos_imagem_ia,
            comandos::gerar_imagem_ia,
            comandos::definir_bandeja,
            comandos::listar_remedios,
            comandos::salvar_remedio,
            comandos::excluir_remedio,
            comandos::pausar_remedio,
            comandos::doses_do_dia,
            comandos::marcar_dose,
            comandos::alertas_saude,
            comandos::registrar_saude,
            comandos::listar_registros_saude,
            comandos::excluir_registro_saude,
            comandos::listar_planos,
            comandos::salvar_plano,
            comandos::excluir_plano,
            comandos::listar_profissionais,
            comandos::salvar_profissional,
            comandos::excluir_profissional,
            comandos::listar_notas_cuidado,
            comandos::criar_nota_cuidado,
            comandos::marcar_nota_cuidado,
            comandos::excluir_nota_cuidado,
            comandos::registrar_sessao,
            comandos::listar_sessoes,
            comandos::excluir_sessao,
            comandos::listar_materias,
            comandos::salvar_materia,
            comandos::excluir_materia,
            comandos::listar_atividades,
            comandos::salvar_atividade,
            comandos::marcar_atividade,
            comandos::excluir_atividade,
            comandos::media_aprovacao,
            comandos::definir_media_aprovacao,
            comandos::listar_aulas,
            comandos::salvar_aula,
            comandos::excluir_aula,
            comandos::registrar_gasto,
            comandos::listar_gastos,
            comandos::excluir_gasto,
            comandos::registrar_entrada,
            comandos::listar_entradas,
            comandos::excluir_entrada,
            comandos::listar_grupos_gasto,
            comandos::salvar_grupo_gasto,
            comandos::excluir_grupo_gasto,
            comandos::listar_contas,
            comandos::salvar_conta,
            comandos::excluir_conta,
            comandos::listar_desejos,
            comandos::criar_desejo,
            comandos::resolver_desejo,
            comandos::excluir_desejo,
            comandos::listar_metas,
            comandos::salvar_meta,
            comandos::excluir_meta,
            comandos::listar_fichas,
            comandos::salvar_ficha,
            comandos::excluir_ficha,
            comandos::listar_hobbies,
            comandos::salvar_hobby,
            comandos::excluir_hobby,
            comandos::listar_livros,
            comandos::salvar_livro,
            comandos::mudar_status_livro,
            comandos::excluir_livro,
            comandos::bytes_anexo,
            comandos::bytes_arquivo,
            comandos::listar_grupos_livro,
            comandos::salvar_grupo_livro,
            comandos::excluir_grupo_livro,
            comandos::listar_anotacoes,
            comandos::salvar_anotacao,
            comandos::excluir_anotacao,
            comandos::anexar_bytes,
            comandos::listar_cartoes,
            comandos::salvar_cartao,
            comandos::mover_cartao,
            comandos::excluir_cartao,
            comandos::listar_quadros,
            comandos::salvar_quadro,
            comandos::excluir_quadro,
            comandos::listar_colunas,
            comandos::salvar_coluna,
            comandos::excluir_coluna,
            comandos::listar_cartoes_org,
            comandos::salvar_cartao_org,
            comandos::marcar_cartao_org,
            comandos::mover_cartao_org,
            comandos::reordenar_cartoes_org,
            comandos::excluir_cartao_org,
            comandos::listar_pastas_projeto,
            comandos::salvar_pasta_projeto,
            comandos::excluir_pasta_projeto,
            comandos::reordenar_pastas_projeto,
            comandos::definir_pasta_do_projeto,
            comandos::listar_pastas_caderno,
            comandos::salvar_pasta_caderno,
            comandos::excluir_pasta_caderno,
            comandos::listar_cadernos,
            comandos::salvar_caderno,
            comandos::excluir_caderno,
            comandos::listar_paginas_caderno,
            comandos::salvar_pagina_caderno,
            comandos::excluir_pagina_caderno,
            comandos::carregar_cena_caderno,
            comandos::salvar_cena_caderno,
            comandos::procurar_no_caderno,
            comandos::listar_apagados_caderno,
            comandos::cena_apagada_caderno,
            comandos::recuperar_apagado_caderno,
            comandos::apagar_de_vez_caderno,
            comandos::sincronia_situacao,
            comandos::sincronia_criar_chave,
            comandos::sincronia_entrar,
            comandos::sincronia_criar_chave_conta,
            comandos::sincronia_entrar_por_conta,
            comandos::sincronia_ligar_protecao,
            comandos::sincronia_desligar_protecao,
            comandos::sincronia_modo_da_chave,
            comandos::sincronia_meu_pacote,
            comandos::sincronia_juntar,
            comandos::sincronia_conteudo,
            comandos::sincronia_guardar_conteudo,
            comandos::sincronia_sair,
            comandos::sincronia_marca,
            comandos::sincronia_criar_recuperacao,
            comandos::sincronia_perguntas,
            comandos::sincronia_entrar_por_recuperacao,
            comandos::sincronia_marca_do_pin,
            comandos::sincronia_conferir_pin,
            comandos::sincronia_dados_locais,
            comandos::sincronia_esvaziar,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Órbita");
}

/// O que a janela pode abrir dentro dela: só as telas do próprio Órbita.
fn endereco_do_app(url: &tauri::Url) -> bool {
    match url.scheme() {
        "tauri" | "about" | "blob" | "data" => true,
        "http" | "https" => matches!(url.host_str(), Some("tauri.localhost" | "localhost")),
        _ => false,
    }
}

#[cfg(test)]
#[test]
fn a_janela_nao_sai_do_orbita() {
    let pode = |u: &str| endereco_do_app(&tauri::Url::parse(u).unwrap());
    assert!(pode("http://tauri.localhost/") && pode("tauri://localhost/") && pode("http://localhost:1420/"));
    assert!(!pode("https://exemplo.com/") && !pode("https://tauri.localhost.exemplo.com/") && !pode("file:///C:/x"));
}

/// Ctrl+Alt+Espaço, de qualquer programa: traz o Órbita para a frente com a captura aberta.
/// Se outro programa já usa o atalho, o Órbita segue sem ele (a captura continua no app).
#[cfg(desktop)]
fn registrar_captura_global(app: &tauri::App) {
    use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

    let atalho = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::Space);
    let plugin = tauri_plugin_global_shortcut::Builder::new()
        .with_handler(move |app, recebido, evento| {
            if recebido == &atalho && evento.state() == ShortcutState::Pressed {
                bandeja::mostrar_janela(app);
                let _ = app.emit("capturar", ());
            }
        })
        .build();
    if app.handle().plugin(plugin).is_ok() {
        if let Err(e) = app.global_shortcut().register(atalho) {
            eprintln!("atalho global de captura indisponível: {e}");
        }
    }
}

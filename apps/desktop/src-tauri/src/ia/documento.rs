//! A IA dentro do documento de texto: mexe no que já está escrito. O texto vai em blocos
//! numerados (parágrafos, títulos, listas) e voltam só os que mudaram; o que a IA não citou
//! fica como está. Imagem, citação e nota viajam como marcas ⟦1⟧, que a tela confere na volta.

use serde::Serialize;

use super::caderno;

/// Limite de cada pedido (a tela reparte o documento grande em partes).
pub const MAXIMO_DE_CARACTERES: usize = 60_000;

pub const SISTEMA: &str = "Você é a IA do documento de texto do Órbita, um app para pessoas neurodivergentes. A pessoa \
está escrevendo um documento (muitas vezes um trabalho da faculdade) e pede ajuda com ele.\n\
\n\
O texto vem em blocos numerados: <bloco n=\"1\">…</bloco>. Cada bloco é um parágrafo, um título, uma lista ou uma tabela, em HTML simples.\n\
\n\
Como responder:\n\
- Para mudar um bloco, devolva o bloco inteiro, já mudado, com o mesmo número: <bloco n=\"3\"><p>texto novo</p></bloco>.\n\
- Devolva SÓ os blocos que mudaram. Bloco que fica igual não aparece na resposta.\n\
- Para apagar um bloco, devolva vazio: <bloco n=\"3\"></bloco>. Só apague se pedirem.\n\
- Para juntar algo novo, devolva o bloco vizinho com o conteúdo dele e o novo junto, na ordem certa: \
<bloco n=\"3\"><p>o que já estava</p><h2>Novo título</h2><p>novo parágrafo</p></bloco>. Num documento vazio, use <bloco n=\"1\">.\n\
- As marcas ⟦1⟧, ⟦2⟧ guardam o lugar de imagens, citações e notas. Copie cada uma igual, uma vez só, no mesmo ponto do texto. Nunca apague nem invente marca.\n\
- Se o pedido for uma pergunta sobre o texto, ou se nada precisar mudar, responda com <resposta><p>…</p></resposta> e nenhum bloco.\n\
- Use só h1, h2, h3, h4, p, ul, ol, li, strong, em, u, s, sub, sup, blockquote, table, thead, tbody, tr, th, td e br. \
Nada de CSS, explicação fora das marcas ou cerca de código.\n\
\n\
Regras do texto:\n\
- Português do Brasil. Faça exatamente o que foi pedido, sem mexer no resto e sem acrescentar assunto.\n\
- Mantenha o sentido e o jeito de escrever da pessoa.\n\
- Não invente fatos, datas, autores, páginas nem referências. Se faltar um dado, escreva [falta: o que falta].\n\
- Não mude o que está entre aspas (citação) nem nomes de autores, a não ser que peçam.";

/// O que cada botão pede. `None` se o modo não existe.
pub fn pedido(modo: &str, livre: &str) -> Option<String> {
    match modo {
        "rever" => Some("Corrija ortografia, acentos, pontuação e concordância. Não troque palavras que já estão certas nem mude o estilo.".into()),
        "simples" => Some("Deixe mais fácil de ler: frases curtas, ordem direta, palavras comuns. Mantenha todas as informações, os termos técnicos \
necessários e o que está entre aspas.".into()),
        "livre" => Some(livre.trim().chars().take(2_000).collect::<String>()).filter(|p| !p.is_empty()),
        _ => None,
    }
}

pub fn montar(pedido: &str, blocos: &[String]) -> String {
    let mut m = format!("Pedido: {pedido}\n\nTexto:\n");
    for (i, b) in blocos.iter().enumerate() {
        m.push_str(&format!("<bloco n=\"{}\">{}</bloco>\n", i + 1, b));
    }
    if blocos.is_empty() {
        m.push_str("(o documento está vazio)\n");
    }
    m
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Bloco {
    pub n: usize,
    pub html: String,
}

/// Os blocos mudados e a resposta (quando o pedido era uma pergunta). `None` se não veio no formato.
pub fn ler(resposta: &str) -> Option<(Vec<Bloco>, String)> {
    let t = caderno::limpar(resposta);
    let mut blocos: Vec<Bloco> = Vec::new();
    let mut resto = t.as_str();
    while let Some(i) = resto.find("<bloco") {
        let depois = &resto[i + 6..];
        let fim_marca = depois.find('>')?;
        let n = depois[..fim_marca].chars().filter(char::is_ascii_digit).collect::<String>().parse::<usize>().ok()?;
        let corpo = &depois[fim_marca + 1..];
        // Resposta cortada no meio: o bloco sem fim não entra (ficaria pela metade).
        let Some(fim) = corpo.find("</bloco>") else { break };
        if !blocos.iter().any(|b| b.n == n) {
            blocos.push(Bloco { n, html: corpo[..fim].trim().to_string() });
        }
        resto = &corpo[fim + 8..];
    }
    let fala = t
        .split_once("<resposta>")
        .map(|(_, r)| r.split_once("</resposta>").map_or(r, |(a, _)| a).trim().to_string())
        .unwrap_or_default();
    if blocos.is_empty() && fala.is_empty() {
        return None;
    }
    Some((blocos, fala))
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn os_blocos_vao_numerados() {
        let m = montar("Corrija", &["<p>a</p>".into(), "<h2>b</h2>".into()]);
        assert!(m.contains("<bloco n=\"1\"><p>a</p></bloco>\n<bloco n=\"2\"><h2>b</h2></bloco>"));
        assert!(montar("x", &[]).contains("vazio"));
    }

    #[test]
    fn cada_botao_tem_seu_pedido() {
        assert!(pedido("rever", "").unwrap().contains("ortografia"));
        assert_eq!(pedido("livre", "  Resuma  ").as_deref(), Some("Resuma"));
        assert_eq!(pedido("livre", "  "), None);
        assert_eq!(pedido("outro", "x"), None);
    }

    #[test]
    fn le_os_blocos_que_mudaram() {
        let (b, f) = ler("```html\n<bloco n=\"2\"><p>novo ⟦1⟧</p></bloco>\n<bloco n=\"5\"></bloco><bloco n=\"2\"><p>de novo</p></bloco>\n```").unwrap();
        assert_eq!(b, vec![Bloco { n: 2, html: "<p>novo ⟦1⟧</p>".into() }, Bloco { n: 5, html: String::new() }]);
        assert!(f.is_empty());
    }

    #[test]
    fn pergunta_vira_resposta_e_bloco_cortado_nao_entra() {
        let (b, f) = ler("<resposta><p>São três partes.</p></resposta>").unwrap();
        assert!(b.is_empty());
        assert_eq!(f, "<p>São três partes.</p>");
        let (b, _) = ler("<bloco n=\"1\"><p>a</p></bloco><bloco n=\"2\"><p>cort").unwrap();
        assert_eq!(b.len(), 1);
        assert!(ler("não sei").is_none());
    }
}

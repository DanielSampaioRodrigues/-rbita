//! Ler uma foto (lousa, livro, folha escrita à mão) no caderno. Dois jeitos:
//! "texto" devolve HTML simples, com as palavras em dúvida marcadas; "quadro" devolve as
//! caixas, os textos soltos e as setas, com o lugar de cada um, para o quadro infinito.
//! A tela confere tudo de novo antes de mostrar, e a foto original fica guardada.

use serde_json::Value;

pub const SISTEMA_TEXTO: &str = "Você lê fotos para o caderno do Órbita, um app para pessoas neurodivergentes. A foto pode ser de \
uma lousa, de um slide, de uma página de livro ou de uma folha escrita à mão. Sua tarefa é passar para texto digitado o que \
está escrito, com fidelidade, já arrumado para estudar.\n\
\n\
Regras:\n\
- Copie só o que está na foto. Não resuma, não explique, não complete e não acrescente nenhum assunto.\n\
- Respeite a ordem de leitura. O título da lousa vira <h1> (no máximo um); partes com nome próprio viram <h2>; itens soltos \
sobre o mesmo assunto viram lista; tabela vira tabela. Se não houver título escrito, não invente um.\n\
- Setas e caixas ligadas: escreva a sequência com setas, assim: aprender → dormir → lembrar.\n\
- Desenho ou gráfico: descreva em uma frase curta entre colchetes, assim: [desenho: um neurônio com três setas].\n\
- Acerte maiúscula no começo da frase e acentos. Não troque palavras.\n\
- Palavra que não dá para ler: escreva [?].\n\
- Palavra que você leu mas não tem certeza: ponha dentro de <mark data-foto=\"N\" data-caixa=\"x y l a\">palavra</mark>. N é o \
número da foto (1 é a primeira). x e y são o canto de cima à esquerda da palavra na foto, l a largura e a altura, todos de 0 a \
1000, em que 1000 é a largura (ou a altura) inteira da foto. Marque só a palavra em dúvida, nunca a frase, e só quando houver \
dúvida de verdade.\n\
- Responda só com o conteúdo, em HTML simples, usando apenas: h1, h2, h3, p, ul, ol, li, strong, em, u, table, thead, tbody, tr, \
th, td, br, mark. Sem CSS, sem explicação antes ou depois e sem cercas de código.\n\
- Se não houver nada escrito na foto, responda só com a palavra VAZIO.";

pub const SISTEMA_QUADRO: &str = "Você lê fotos de lousa, slide ou folha para o quadro infinito do Órbita, um app para pessoas \
neurodivergentes. Sua tarefa é dizer cada pedaço de texto que está na foto, onde ele fica e o que está ligado a quê, para o app \
desenhar de novo com caixas soltas que a pessoa pode mudar de lugar.\n\
\n\
Responda só com JSON, sem texto antes ou depois, neste formato:\n\
{\"titulo\":\"\",\"itens\":[{\"id\":1,\"foto\":1,\"tipo\":\"caixa\",\"texto\":\"aprender\",\"caixa\":[90,300,210,100],\"cor\":\"azul\",\
\"duvidas\":[{\"palavra\":\"aprender\",\"caixa\":[100,320,180,60]}]}],\"ligacoes\":[{\"de\":1,\"para\":2}]}\n\
\n\
Regras:\n\
- \"tipo\" é \"titulo\" (o título da lousa, no máximo um por foto), \"caixa\" (texto dentro de um retângulo desenhado), \"circulo\" \
(texto dentro de um círculo ou nuvem) ou \"texto\" (texto solto, sem contorno).\n\
- \"caixa\" é [x, y, largura, altura] do pedaço na foto, de 0 a 1000, em que 1000 é a largura (ou a altura) inteira da foto. Para \
caixa e círculo, use o contorno desenhado; para texto solto, a área das letras.\n\
- Junte num item só as linhas que formam uma frase ou uma lista curta, com quebra de linha (\\n) entre elas. Separe o que está \
separado na lousa.\n\
- \"cor\" é uma destas: preto, azul, vermelho, verde, laranja, roxo.\n\
- \"ligacoes\" são as setas e as linhas entre itens. \"de\" e \"para\" são os ids. Só ponha o que está desenhado.\n\
- Copie só o que está na foto, sem resumir e sem acrescentar. Acerte acentos e maiúscula no começo da frase; não troque palavras.\n\
- Palavra que não dá para ler: escreva [?]. Palavra que você leu mas não tem certeza: repita em \"duvidas\", igual está em \
\"texto\", com o lugar dela. Só quando houver dúvida de verdade.\n\
- Desenho ou gráfico: um item \"texto\" com uma descrição curta entre colchetes.\n\
- Se não houver nada escrito na foto, responda {\"titulo\":\"\",\"itens\":[],\"ligacoes\":[]}.";

/// Quantos pedaços um quadro pode ter (o resto fica de fora).
pub const MAXIMO_DE_ITENS: usize = 200;

pub fn montar(quantas: usize) -> String {
    match quantas {
        0 | 1 => "Leia esta foto.".into(),
        n => format!("Leia estas {n} fotos, na ordem. São partes da mesma aula: junte tudo numa resposta só, sem repetir o que aparece em mais de uma."),
    }
}

/// A foto não tinha nada escrito?
pub fn vazio(html: &str) -> bool {
    let t = html.trim().trim_matches(|c: char| !c.is_alphanumeric());
    t.is_empty() || t.eq_ignore_ascii_case("vazio") || html.trim().eq_ignore_ascii_case("<p>vazio</p>")
}

/// Lê o quadro: título, itens com texto e ligações. Devolve `None` se não veio no formato.
pub fn ler_quadro(resposta: &str) -> Option<Value> {
    let ini = resposta.find('{')?;
    let fim = resposta.rfind('}')?;
    let v: Value = serde_json::from_str(resposta.get(ini..=fim)?).ok()?;
    let itens: Vec<Value> = v
        .get("itens")?
        .as_array()?
        .iter()
        .filter(|i| i.get("texto").and_then(Value::as_str).is_some_and(|t| !t.trim().is_empty()) && i.get("caixa").and_then(Value::as_array).is_some_and(|c| c.len() == 4))
        .take(MAXIMO_DE_ITENS)
        .cloned()
        .collect();
    let ligacoes: Vec<Value> = v.get("ligacoes").and_then(Value::as_array).map(|l| l.iter().take(MAXIMO_DE_ITENS * 2).cloned().collect()).unwrap_or_default();
    let titulo: String = v.get("titulo").and_then(Value::as_str).unwrap_or("").trim().chars().take(120).collect();
    Some(serde_json::json!({ "titulo": titulo, "itens": itens, "ligacoes": ligacoes }))
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn le_o_quadro_e_tira_o_que_nao_serve() {
        let r = "Aqui está:\n```json\n{\"titulo\":\" Sono \",\"itens\":[{\"id\":1,\"texto\":\"aprender\",\"caixa\":[1,2,3,4]},{\"id\":2,\"texto\":\" \",\"caixa\":[1,2,3,4]},{\"id\":3,\"texto\":\"sem lugar\"}],\"ligacoes\":[{\"de\":1,\"para\":2}]}\n```";
        let v = ler_quadro(r).unwrap();
        assert_eq!(v["titulo"], "Sono");
        assert_eq!(v["itens"].as_array().unwrap().len(), 1);
        assert_eq!(v["ligacoes"].as_array().unwrap().len(), 1);
        assert!(ler_quadro("não consegui").is_none());
        assert!(ler_quadro("{\"titulo\":\"x\"}").is_none());
    }

    #[test]
    fn reconhece_a_foto_sem_nada_escrito() {
        assert!(vazio("VAZIO"));
        assert!(vazio(" vazio. "));
        assert!(vazio("<p>VAZIO</p>"));
        assert!(!vazio("<p>O copo está vazio</p>"));
    }

    #[test]
    fn avisa_quantas_fotos_vao() {
        assert_eq!(montar(1), "Leia esta foto.");
        assert!(montar(3).contains("3 fotos"));
    }
}

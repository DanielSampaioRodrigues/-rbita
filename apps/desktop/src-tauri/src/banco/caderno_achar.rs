//! Procurar dentro dos cadernos e recuperar o que foi apagado.
//!
//! A procura olha o que é letra digitada: caixas de texto, documentos, títulos de página, o
//! texto dos PDFs trazidos (`caderno.texto-anexo.<anexo>`) e o das gravações passadas para
//! texto. A letra à mão só entra depois de virar texto.
//!
//! O que é apagado fica marcado (`excluido_em`) e pode voltar. "Apagar de vez" esvazia o
//! registro, que continua existindo só para a sincronização saber que ele foi embora.

use std::collections::HashSet;

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use unicode_normalization::char::is_combining_mark;
use unicode_normalization::UnicodeNormalization;

use super::caderno::{ler_pagina, Pagina};
use super::{agora_ms, anexos, valores};
use crate::erro::Erro;

const DE_VEZ: &str = "de_vez";

// ---------- Procurar ----------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AchadoCaderno {
    pub caderno_id: String,
    pub caderno_nome: String,
    pub modo: String,
    /// Vazio quando o achado está numa gravação.
    pub pagina_id: String,
    /// Número da página, contando a partir de 1 (0 numa gravação).
    pub numero: i64,
    pub titulo: String,
    /// "folha", "texto", "titulo", "pdf" ou "aula".
    pub onde: String,
    /// O trecho, partido em volta do que foi achado (para marcar na tela).
    pub antes: String,
    pub achado: String,
    pub depois: String,
    /// A caixa de texto em que está (vazio fora da folha).
    pub elemento_id: String,
    pub aula_id: String,
    /// Hora em que foi dito, numa gravação (ms).
    pub em: i64,
}

/// Da cena, só o que tem letra: os pontos dos traços nem chegam a ser guardados na memória.
#[derive(Default, Deserialize)]
struct CenaTexto {
    #[serde(default)]
    elementos: Vec<ElementoTexto>,
    #[serde(default)]
    documento: Option<String>,
}

#[derive(Deserialize)]
struct ElementoTexto {
    #[serde(default)]
    tipo: String,
    #[serde(default)]
    texto: Option<String>,
    #[serde(default)]
    id: String,
    #[serde(default, rename = "anexoId")]
    anexo_id: Option<String>,
}

/// O texto de um HTML do editor: sem as marcas, com um espaço entre os blocos.
fn sem_marcas(html: &str) -> String {
    let mut s = String::with_capacity(html.len());
    let mut resto = html;
    while let Some(i) = resto.find('<') {
        s.push_str(&resto[..i]);
        let Some(f) = resto[i..].find('>') else {
            resto = "";
            break;
        };
        let nome: String = resto[i + 1..i + f].trim_start_matches('/').chars().take_while(|c| c.is_ascii_alphanumeric()).collect();
        // Um negrito no meio da palavra não separa a palavra.
        if !matches!(nome.as_str(), "strong" | "em" | "b" | "i" | "u" | "s" | "span" | "mark" | "a" | "sup" | "sub" | "code") {
            s.push(' ');
        }
        resto = &resto[i + f + 1..];
    }
    s.push_str(resto);
    let s = s.replace("&nbsp;", " ").replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&#39;", "'").replace("&amp;", "&");
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Minúsculas e sem acento, letra por letra, sabendo de que letra do original cada uma veio.
fn alisar(texto: &[char]) -> (Vec<char>, Vec<usize>) {
    let (mut liso, mut de) = (Vec::with_capacity(texto.len()), Vec::with_capacity(texto.len()));
    for (i, c) in texto.iter().enumerate() {
        for d in std::iter::once(*c).nfkd().filter(|d| !is_combining_mark(*d)) {
            for m in d.to_lowercase() {
                liso.push(m);
                de.push(i);
            }
        }
    }
    (liso, de)
}

fn posicao(texto: &[char], palavra: &[char]) -> Option<usize> {
    if palavra.is_empty() || palavra.len() > texto.len() {
        return None;
    }
    texto.windows(palavra.len()).position(|j| j == palavra)
}

struct Procura {
    frase: Vec<char>,
    palavras: Vec<Vec<char>>,
}

impl Procura {
    fn nova(texto: &str) -> Option<Self> {
        let limpo = texto.split_whitespace().collect::<Vec<_>>().join(" ");
        let (frase, _) = alisar(&limpo.chars().collect::<Vec<_>>());
        if frase.iter().filter(|c| c.is_alphanumeric()).count() < 2 {
            return None;
        }
        let palavras = frase.split(|c| *c == ' ').map(|p| p.to_vec()).collect();
        Some(Procura { frase, palavras })
    }

    /// A frase como foi escrita; se não houver, todas as palavras, em qualquer ordem.
    fn achar(&self, texto: &str) -> Option<(String, String, String)> {
        let original: Vec<char> = texto.chars().collect();
        let (liso, de) = alisar(&original);
        let (i, tam) = match posicao(&liso, &self.frase) {
            Some(i) => (i, self.frase.len()),
            None => {
                let lugares = self.palavras.iter().map(|p| posicao(&liso, p).map(|i| (i, p.len()))).collect::<Option<Vec<_>>>()?;
                *lugares.iter().min()?
            }
        };
        let (ini, fim) = (de[i], de[i + tam - 1] + 1);
        // Do começo de uma palavra, uns 40 sinais antes, até o fim de outra, uns 90 depois.
        let mut a = ini.saturating_sub(40);
        while a > 0 && a < ini && original[a - 1] != ' ' {
            a += 1;
        }
        let mut b = (fim + 90).min(original.len());
        while b < original.len() && b > fim && original[b] != ' ' {
            b -= 1;
        }
        let junta = |l: &[char]| l.iter().collect::<String>();
        Some((
            format!("{}{}", if a > 0 { "…" } else { "" }, junta(&original[a..ini])),
            junta(&original[ini..fim]),
            format!("{}{}", junta(&original[fim..b]), if b < original.len() { "…" } else { "" }),
        ))
    }
}

fn valor(conn: &Connection, chave: &str) -> Option<Value> {
    valores::ler(conn, chave).ok().flatten().and_then(|v| serde_json::from_str(&v).ok())
}

/// Procura nos cadernos (ou só em `caderno_id`, se vier). Um achado por página.
pub fn procurar(conn: &Connection, texto: &str, caderno_id: &str, maximo: usize) -> Result<Vec<AchadoCaderno>, Erro> {
    let Some(q) = Procura::nova(texto) else { return Ok(vec![]) };
    let mut achados = Vec::new();
    let mut c = conn.prepare(
        "SELECT id, titulo, estado FROM item WHERE tipo = 'caderno' AND excluido_em IS NULL AND (?1 = '' OR id = ?1) ORDER BY alterado_em DESC",
    )?;
    let cadernos = c.query_map([caderno_id], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))?.collect::<Result<Vec<_>, _>>()?;
    let mut p = conn.prepare("SELECT id, dados, conteudo FROM item WHERE tipo = 'caderno_pagina' AND pai_id = ?1 AND excluido_em IS NULL ORDER BY ordem, criado_em")?;
    for (id, nome, modo) in cadernos {
        let mut linhas = p.query([&id])?;
        let mut numero = 0;
        while let Some(l) = linhas.next()? {
            numero += 1;
            let dados: Value = serde_json::from_str(&l.get::<_, String>(1)?).unwrap_or_default();
            let titulo = dados.get("titulo").and_then(Value::as_str).unwrap_or("").to_string();
            let cena: CenaTexto = serde_json::from_str(&l.get::<_, String>(2)?).unwrap_or_default();
            // O nome escrito na capa não é achado: é o próprio nome do caderno.
            let capa = dados.pointer("/papel/capa").is_some_and(|c| !c.is_null());
            let novo = |onde: &str, (antes, achado, depois): (String, String, String), elemento: &str| {
                Ok::<_, Erro>(AchadoCaderno {
                    caderno_id: id.clone(), caderno_nome: nome.clone(), modo: modo.clone(), pagina_id: l.get(0)?, numero, titulo: titulo.clone(),
                    onde: onde.into(), antes, achado, depois, elemento_id: elemento.into(), aula_id: String::new(), em: 0,
                })
            };
            // Do mais preciso para o mais largo: o documento, cada caixa, o PDF, o título.
            let achado = if let Some(t) = cena.documento.as_deref().and_then(|d| q.achar(&sem_marcas(d))) {
                Some(novo("texto", t, "")?)
            } else if let Some((t, e)) = cena.elementos.iter().filter(|e| e.tipo == "texto").find_map(|e| {
                let t = sem_marcas(e.texto.as_deref()?);
                if capa && t == nome { None } else { q.achar(&t).map(|a| (a, e.id.as_str())) }
            }) {
                Some(novo("folha", t, e)?)
            } else {
                let folha = dados.pointer("/papel/anexoId").and_then(Value::as_str);
                let pdf = folha.into_iter().chain(cena.elementos.iter().filter_map(|e| e.anexo_id.as_deref()));
                match pdf.filter_map(|a| valor(conn, &format!("caderno.texto-anexo.{a}"))).find_map(|v| q.achar(v.as_str()?)) {
                    Some(t) => Some(novo("pdf", t, "")?),
                    None => match q.achar(&titulo) {
                        Some(t) => Some(novo("titulo", t, "")?),
                        None => None,
                    },
                }
            };
            achados.extend(achado);
            if achados.len() >= maximo {
                return Ok(achados);
            }
        }
        for a in valor(conn, &format!("caderno.aulas.{id}")).as_ref().and_then(Value::as_array).into_iter().flatten() {
            let Some(aula) = a.get("id").and_then(Value::as_str) else { continue };
            let Some(v) = valor(conn, &format!("caderno.aula-texto.{aula}")) else { continue };
            let fala = v.get("falas").and_then(Value::as_array).into_iter().flatten().find_map(|f| Some((q.achar(f.get("texto")?.as_str()?)?, f.get("em")?.as_f64()?)));
            if let Some(((antes, achado, depois), em)) = fala {
                achados.push(AchadoCaderno {
                    caderno_id: id.clone(), caderno_nome: nome.clone(), modo: modo.clone(), pagina_id: String::new(), numero: 0,
                    titulo: a.get("nome").and_then(Value::as_str).unwrap_or("").into(), onde: "aula".into(), antes, achado, depois, elemento_id: String::new(), aula_id: aula.into(), em: em as i64,
                });
            }
        }
    }
    achados.truncate(maximo);
    Ok(achados)
}

// ---------- Apagados ----------

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Apagado {
    pub id: String,
    /// "caderno" ou "pagina".
    pub tipo: String,
    /// Nome do caderno, ou título da página (pode ser vazio).
    pub nome: String,
    pub modo: String,
    pub caderno_id: String,
    pub caderno_nome: String,
    pub quando: i64,
    /// Quantas páginas voltam junto (1 para uma página).
    pub paginas: i64,
    /// A página para a miniatura: ela mesma, ou a primeira do caderno.
    pub pagina: Option<Pagina>,
}

fn tem_algo(cena: &str) -> bool {
    let c: CenaTexto = serde_json::from_str(cena).unwrap_or_default();
    !c.elementos.is_empty() || c.documento.is_some_and(|d| !sem_marcas(&d).is_empty())
}

/// O que dá para recuperar, do mais novo para o mais antigo. Com `caderno_id`, só as páginas
/// dele; sem, os cadernos e as páginas dos cadernos que existem. Folha em branco não aparece.
pub fn listar_apagados(conn: &Connection, caderno_id: &str) -> Result<Vec<Apagado>, Erro> {
    let mut lista = Vec::new();
    if caderno_id.is_empty() {
        let mut c = conn.prepare(
            "SELECT id, titulo, estado, excluido_em,
                    (SELECT count(*) FROM item p WHERE p.tipo = 'caderno_pagina' AND p.pai_id = i.id AND p.excluido_em = i.excluido_em)
             FROM item i WHERE tipo = 'caderno' AND excluido_em IS NOT NULL AND coalesce(estado, '') <> ?1",
        )?;
        let cadernos = c
            .query_map([DE_VEZ], |r| Ok(Apagado { id: r.get(0)?, tipo: "caderno".into(), nome: r.get(1)?, modo: r.get(2)?, caderno_id: r.get(0)?, caderno_nome: r.get(1)?, quando: r.get(3)?, paginas: r.get(4)?, pagina: None }))?
            .collect::<Result<Vec<_>, _>>()?;
        for mut a in cadernos {
            a.pagina = conn
                .query_row(
                    "SELECT id, pai_id, ordem, dados, criado_em FROM item WHERE tipo = 'caderno_pagina' AND pai_id = ?1 AND excluido_em = ?2 ORDER BY ordem, criado_em LIMIT 1",
                    params![a.id, a.quando],
                    ler_pagina,
                )
                .optional()?;
            lista.push(a);
        }
    }
    let mut p = conn.prepare(
        "SELECT p.id, p.pai_id, p.ordem, p.dados, p.criado_em, p.conteudo, p.excluido_em, c.titulo, c.estado
         FROM item p JOIN item c ON c.id = p.pai_id AND c.tipo = 'caderno' AND c.excluido_em IS NULL
         WHERE p.tipo = 'caderno_pagina' AND p.excluido_em IS NOT NULL AND coalesce(p.estado, '') <> ?1 AND (?2 = '' OR p.pai_id = ?2)",
    )?;
    let mut linhas = p.query(params![DE_VEZ, caderno_id])?;
    while let Some(l) = linhas.next()? {
        if !tem_algo(&l.get::<_, String>(5)?) {
            continue;
        }
        let pagina = ler_pagina(l)?;
        lista.push(Apagado { id: pagina.id.clone(), tipo: "pagina".into(), nome: pagina.titulo.clone(), modo: l.get(8)?, caderno_id: pagina.caderno_id.clone(), caderno_nome: l.get(7)?, quando: l.get(6)?, paginas: 1, pagina: Some(pagina) });
    }
    lista.sort_by_key(|a| std::cmp::Reverse(a.quando));
    Ok(lista)
}

/// A cena de uma página apagada (para a miniatura).
pub fn cena_apagada(conn: &Connection, id: &str) -> Result<String, Erro> {
    Ok(conn.query_row("SELECT conteudo FROM item WHERE id = ?1 AND tipo = 'caderno_pagina' AND excluido_em IS NOT NULL", [id], |r| r.get(0)).optional()?.unwrap_or_default())
}

/// Traz de volta. O caderno volta com as páginas que saíram junto com ele; a pasta que não
/// existe mais deixa o caderno fora de pasta.
pub fn recuperar(conn: &Connection, id: &str) -> Result<(), Erro> {
    let agora = agora_ms();
    let quando: Option<i64> = conn
        .query_row("SELECT excluido_em FROM item WHERE id = ?1 AND tipo IN ('caderno', 'caderno_pagina') AND excluido_em IS NOT NULL AND coalesce(estado, '') <> ?2", params![id, DE_VEZ], |r| r.get(0))
        .optional()?;
    let quando = quando.ok_or(Erro::NaoEncontrado)?;
    conn.execute("UPDATE item SET excluido_em = NULL, alterado_em = ?2 WHERE pai_id = ?1 AND tipo = 'caderno_pagina' AND excluido_em = ?3 AND coalesce(estado, '') <> ?4", params![id, agora, quando, DE_VEZ])?;
    conn.execute(
        "UPDATE item SET pai_id = '' WHERE id = ?1 AND tipo = 'caderno' AND pai_id <> '' AND NOT EXISTS (SELECT 1 FROM item p WHERE p.id = item.pai_id AND p.excluido_em IS NULL)",
        [id],
    )?;
    conn.execute("UPDATE item SET excluido_em = NULL, alterado_em = ?2 WHERE id = ?1", params![id, agora])?;
    Ok(())
}

/// Os códigos (UUID) que aparecem num texto.
fn codigos(texto: &str, mut ver: impl FnMut(&str)) {
    let b = texto.as_bytes();
    let mut i = 8;
    while i + 28 <= b.len() {
        if b[i] == b'-' && b[i + 5] == b'-' && b[i + 10] == b'-' && b[i + 15] == b'-' {
            if let Some(c) = texto.get(i - 8..i + 28) {
                ver(c);
            }
            i += 28;
        } else {
            i += 1;
        }
    }
}

/// Apaga de vez um caderno ou uma página que já estava em Apagados: o que havia escrito, as
/// gravações e as imagens que mais nada usa. Não tem volta.
pub fn apagar_de_vez(conn: &Connection, id: &str) -> Result<(), Erro> {
    let agora = agora_ms();
    let existe = conn.query_row("SELECT 1 FROM item WHERE id = ?1 AND tipo IN ('caderno', 'caderno_pagina') AND excluido_em IS NOT NULL", [id], |_| Ok(())).optional()?;
    if existe.is_none() {
        return Err(Erro::NaoEncontrado);
    }
    // As gravações do caderno e o que foi dito nelas.
    let chave = format!("caderno.aulas.{id}");
    for a in valor(conn, &chave).as_ref().and_then(Value::as_array).into_iter().flatten() {
        if let Some(aula) = a.get("id").and_then(Value::as_str) {
            valores::apagar(conn, &format!("caderno.aula-texto.{aula}")).ok();
        }
    }
    if valores::ler(conn, &chave)?.is_some() {
        valores::apagar(conn, &chave)?;
    }
    let mut c = conn.prepare("SELECT DISTINCT l.destino_id FROM ligacao l JOIN item i ON i.id = l.origem_id WHERE l.destino_tipo = 'anexo' AND l.excluido_em IS NULL AND (i.id = ?1 OR (i.pai_id = ?1 AND i.tipo = 'caderno_pagina'))")?;
    let mut soltos: HashSet<String> = c.query_map([id], |r| r.get(0))?.collect::<Result<_, _>>()?;
    // Imagens usadas nas páginas, mesmo que presas a outro lugar.
    let mut donos: HashSet<String> = HashSet::new();
    let mut c = conn.prepare("SELECT conteudo, dados FROM item WHERE (id = ?1 OR pai_id = ?1) AND tipo IN ('caderno', 'caderno_pagina')")?;
    let mut l = c.query([id])?;
    while let Some(r) = l.next()? {
        for t in [r.get::<_, String>(0)?, r.get::<_, String>(1)?] {
            codigos(&t, |x| { donos.insert(x.to_string()); });
        }
    }
    drop(l);
    conn.execute(
        "UPDATE item SET titulo = '', conteudo = '', dados = '{}', estado = ?2, excluido_em = ?3, alterado_em = ?3 WHERE (id = ?1 AND tipo IN ('caderno', 'caderno_pagina')) OR (pai_id = ?1 AND tipo = 'caderno_pagina')",
        params![id, DE_VEZ, agora],
    )?;
    let mut c = conn.prepare("SELECT 1 FROM anexo WHERE id = ?1 AND excluido_em IS NULL")?;
    for x in donos {
        if c.exists([&x])? {
            soltos.insert(x);
        }
    }
    // Uma página duplicada ou um adesivo guardado podem usar a mesma imagem: essas ficam.
    if !soltos.is_empty() {
        let mut c = conn.prepare("SELECT conteudo, dados FROM item UNION ALL SELECT valor, '' FROM config")?;
        let mut l = c.query([])?;
        while let Some(r) = l.next()? {
            for t in [r.get::<_, Option<String>>(0)?, r.get::<_, Option<String>>(1)?].into_iter().flatten() {
                codigos(&t, |x| { soltos.remove(x); });
            }
        }
        for a in &soltos {
            // Preso também a outra coisa (uma ideia, um projeto): fica.
            let outro: bool = conn.query_row(
                "SELECT EXISTS (SELECT 1 FROM ligacao l JOIN item i ON i.id = l.origem_id WHERE l.destino_id = ?1 AND l.destino_tipo = 'anexo' AND l.excluido_em IS NULL AND i.excluido_em IS NULL AND i.tipo NOT IN ('caderno', 'caderno_pagina'))",
                [a],
                |r| r.get(0),
            )?;
            if !outro {
                anexos::excluir(conn, a)?;
                valores::apagar(conn, &format!("caderno.texto-anexo.{a}")).ok();
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::super::caderno::*;
    use super::*;
    use crate::banco::testes::banco_de_teste;

    fn novo(conn: &Connection, nome: &str) -> Caderno {
        salvar_caderno(conn, Caderno { id: String::new(), nome: nome.into(), modo: "caderno".into(), capa: Capa::default(), capa_cena: String::new(), pasta_id: String::new(), criado_em: 0 }).unwrap()
    }
    fn pagina(conn: &Connection, c: &Caderno, cena: &str) -> Pagina {
        let p = salvar_pagina(conn, Pagina { id: String::new(), caderno_id: c.id.clone(), ordem: 0.0, tamanho: "a4".into(), papel: Value::Null, titulo: String::new(), marcado: false, criado_em: 0 }).unwrap();
        salvar_cena(conn, &p.id, cena).unwrap();
        p
    }

    #[test]
    fn acha_sem_acento_e_diz_onde_esta() {
        let (_p, conn) = banco_de_teste();
        let c = novo(&conn, "Neuro");
        let pg = pagina(&conn, &c, r#"{"versao":1,"elementos":[{"tipo":"traco","pontos":[{"x":1,"y":2}]},{"tipo":"texto","id":"e1","x":10,"texto":"<p>A <strong>amíg</strong>dala &amp; o medo</p>"}]}"#);
        let a = procurar(&conn, "AMIGDALA", "", 10).unwrap();
        assert_eq!(a.len(), 1);
        assert_eq!((a[0].pagina_id.as_str(), a[0].numero, a[0].onde.as_str(), a[0].elemento_id.as_str()), (pg.id.as_str(), 2, "folha", "e1"));
        assert_eq!((a[0].antes.as_str(), a[0].achado.as_str(), a[0].depois.as_str()), ("A ", "amígdala", " & o medo"));
        // Todas as palavras, em qualquer ordem; faltando uma, não é achado.
        assert_eq!(procurar(&conn, "medo amigdala", &c.id, 10).unwrap().len(), 1);
        assert!(procurar(&conn, "medo hipocampo", "", 10).unwrap().is_empty());
        assert!(procurar(&conn, "a", "", 10).unwrap().is_empty());
        // O nome na capa não conta.
        let mut capa = pagina(&conn, &c, r#"{"elementos":[{"tipo":"texto","id":"n","texto":"<p>Neuro</p>"}]}"#);
        assert_eq!(procurar(&conn, "neuro", "", 10).unwrap().len(), 1);
        capa.papel = serde_json::json!({ "capa": { "tipo": "cor", "valor": "mar" } });
        salvar_pagina(&conn, capa).unwrap();
        assert!(procurar(&conn, "neuro", "", 10).unwrap().is_empty());
        assert!(procurar(&conn, "medo", "outro", 10).unwrap().is_empty());
    }

    #[test]
    fn acha_em_documento_titulo_pdf_e_gravacao() {
        let (_p, conn) = banco_de_teste();
        let c = novo(&conn, "Aulas");
        let longo = format!("<p>{}sinapse{}</p>", "antes ".repeat(30), " depois".repeat(40));
        pagina(&conn, &c, &serde_json::json!({ "elementos": [], "documento": longo }).to_string());
        let mut p = pagina(&conn, &c, r#"{"elementos":[]}"#);
        p.titulo = "Dendritos".into();
        p.papel = serde_json::json!({ "anexoId": "a1" });
        salvar_pagina(&conn, p).unwrap();
        valores::gravar(&conn, "caderno.texto-anexo.a1", r#""O axônio conduz o impulso""#).unwrap();
        valores::gravar(&conn, &format!("caderno.aulas.{}", c.id), r#"[{"id":"g1","nome":"Aula 3"}]"#).unwrap();
        valores::gravar(&conn, "caderno.aula-texto.g1", r#"{"prontos":[],"falas":[{"em":1000,"texto":"oi"},{"em":5000,"texto":"a mielina acelera"}]}"#).unwrap();
        let um = |t: &str| procurar(&conn, t, "", 10).unwrap().remove(0);
        let s = um("sinapse");
        assert_eq!(s.onde, "texto");
        assert!(s.antes.starts_with("…antes") && s.depois.ends_with("depois…"));
        assert_eq!(um("dendritos").onde, "titulo");
        assert_eq!((um("axonio").onde, um("axonio").numero), ("pdf".into(), 3));
        assert_eq!((um("mielina").aula_id, um("mielina").em, um("mielina").titulo), ("g1".into(), 5000, "Aula 3".into()));
    }

    #[test]
    fn recupera_pagina_e_caderno_com_o_que_saiu_junto() {
        let (_p, conn) = banco_de_teste();
        let pasta = salvar_pasta(&conn, PastaCaderno { id: String::new(), nome: "Faculdade".into(), cor: String::new(), criado_em: 0 }).unwrap();
        let mut c = novo(&conn, "Neuro");
        c.pasta_id = pasta.id.clone();
        let c = salvar_caderno(&conn, c).unwrap();
        let p1 = pagina(&conn, &c, r#"{"elementos":[{"tipo":"texto","texto":"um"}]}"#);
        let p2 = pagina(&conn, &c, r#"{"elementos":[{"tipo":"texto","texto":"dois"}]}"#);
        let branca = pagina(&conn, &c, "");
        excluir_pagina(&conn, &p1.id).unwrap();
        excluir_pagina(&conn, &branca.id).unwrap();
        // A folha em branco não aparece.
        let l = listar_apagados(&conn, &c.id).unwrap();
        assert_eq!(l.iter().map(|a| a.id.as_str()).collect::<Vec<_>>(), [p1.id.as_str()]);
        assert!(cena_apagada(&conn, &p1.id).unwrap().contains("um"));
        std::thread::sleep(std::time::Duration::from_millis(3));
        excluir_pasta(&conn, &pasta.id).unwrap();
        excluir_caderno(&conn, &c.id).unwrap();
        let l = listar_apagados(&conn, "").unwrap();
        assert_eq!((l.len(), l[0].tipo.as_str(), l[0].paginas), (1, "caderno", 2));
        recuperar(&conn, &c.id).unwrap();
        // Volta com as duas que tinha; a que já estava apagada antes continua apagada.
        let pgs = listar_paginas(&conn, &c.id).unwrap();
        assert_eq!(pgs.len(), 2);
        assert!(pgs.iter().any(|p| p.id == p2.id) && pgs.iter().all(|p| p.id != p1.id));
        assert_eq!(listar_cadernos(&conn).unwrap()[0].pasta_id, "");
        recuperar(&conn, &p1.id).unwrap();
        assert_eq!(listar_paginas(&conn, &c.id).unwrap().len(), 3);
        assert!(recuperar(&conn, &p1.id).is_err());
    }

    #[test]
    fn apagar_de_vez_leva_o_escrito_e_so_as_imagens_que_ninguem_usa() {
        let (_p, conn) = banco_de_teste();
        let c = novo(&conn, "Neuro");
        let fica = novo(&conn, "Outro");
        let p = pagina(&conn, &c, "");
        let so_dele = anexos::anexar_arquivo(&conn, &p.id, "a.png", b"1").unwrap();
        let dos_dois = anexos::anexar_arquivo(&conn, &p.id, "b.png", b"2").unwrap();
        let adesivo = anexos::anexar_arquivo(&conn, &c.id, "c.png", b"3").unwrap();
        let som = anexos::anexar_arquivo(&conn, &c.id, "aula.m4a", b"4").unwrap();
        let cena = |ids: &[&str]| serde_json::json!({ "elementos": ids.iter().map(|i| serde_json::json!({ "tipo": "imagem", "anexoId": i })).collect::<Vec<_>>() }).to_string();
        salvar_cena(&conn, &p.id, &cena(&[&so_dele.id, &dos_dois.id])).unwrap();
        pagina(&conn, &fica, &cena(&[&dos_dois.id]));
        valores::gravar(&conn, "caderno.bib.x", &serde_json::json!({ "cena": cena(&[&adesivo.id]) }).to_string()).unwrap();
        valores::gravar(&conn, &format!("caderno.aulas.{}", c.id), &serde_json::json!([{ "id": "g1", "pedacos": [{ "anexoId": som.id }] }]).to_string()).unwrap();
        valores::gravar(&conn, "caderno.aula-texto.g1", r#"{"falas":[]}"#).unwrap();
        assert!(apagar_de_vez(&conn, &c.id).is_err(), "só o que já está em Apagados");
        excluir_caderno(&conn, &c.id).unwrap();
        assert!(anexos::conteudo(&conn, &som.id).is_ok(), "enquanto dá para recuperar, a gravação fica");
        apagar_de_vez(&conn, &c.id).unwrap();
        assert!(listar_apagados(&conn, "").unwrap().is_empty());
        assert!(recuperar(&conn, &c.id).is_err());
        assert!(anexos::conteudo(&conn, &so_dele.id).is_err());
        assert!(anexos::conteudo(&conn, &som.id).is_err());
        assert!(anexos::conteudo(&conn, &dos_dois.id).is_ok());
        assert!(anexos::conteudo(&conn, &adesivo.id).is_ok());
        assert_eq!(valores::ler(&conn, "caderno.aula-texto.g1").unwrap(), None);
        assert_eq!(cena_apagada(&conn, &p.id).unwrap(), "");
    }
}

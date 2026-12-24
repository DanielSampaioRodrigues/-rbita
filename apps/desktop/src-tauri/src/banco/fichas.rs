//! Fichas: registros simples dos espaços Compras, Saúde (exames, vacinas, ciclo),
//! Pets, Lazer e a lista "Para fazer" do Hoje. Todas moram na tabela comum `item`, cada uma com o seu `tipo`, e o
//! que é próprio de cada uma vai em `dados` (JSON), lido e escrito pela tela. Assim um
//! espaço novo não pede mudança no banco. PDFs e fotos usam os anexos do item.

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::{agora_ms, novo_id};
use crate::erro::Erro;

/// Os tipos que podem ser lidos e gravados por aqui. Os outros itens (projetos, notas,
/// cadernos...) têm módulo próprio e nunca são tocados por estes comandos.
const TIPOS: &[&str] = &["compra", "exame", "vacina", "ciclo", "pet", "pet_vem", "pet_cuidado", "obra", "fazer"];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Ficha {
    #[serde(default)]
    pub id: String,
    pub tipo: String,
    pub titulo: String,
    #[serde(default)]
    pub notas: String,
    #[serde(default)]
    pub estado: String,
    /// Campos próprios do tipo. Sempre um objeto.
    #[serde(default)]
    pub dados: Value,
    /// De quem é (o pet dono do cuidado, por exemplo).
    #[serde(default)]
    pub pai_id: Option<String>,
    #[serde(default)]
    pub criado_em: i64,
    #[serde(default)]
    pub alterado_em: i64,
}

fn conferir_tipo(tipo: &str) -> Result<(), Erro> {
    if TIPOS.contains(&tipo) {
        Ok(())
    } else {
        Err(Erro::Interno("tipo de ficha desconhecido".into()))
    }
}

pub fn listar(conn: &Connection, tipo: &str) -> Result<Vec<Ficha>, Erro> {
    conferir_tipo(tipo)?;
    let mut c = conn.prepare(
        "SELECT id, tipo, titulo, conteudo, coalesce(estado, ''), dados, pai_id, criado_em, alterado_em
         FROM item WHERE tipo = ?1 AND excluido_em IS NULL ORDER BY criado_em, id",
    )?;
    let lista = c
        .query_map([tipo], |r| {
            Ok(Ficha {
                id: r.get(0)?,
                tipo: r.get(1)?,
                titulo: r.get(2)?,
                notas: r.get(3)?,
                estado: r.get(4)?,
                dados: objeto(serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or(Value::Null)),
                pai_id: r.get(6)?,
                criado_em: r.get(7)?,
                alterado_em: r.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(lista)
}

fn objeto(v: Value) -> Value {
    if v.is_object() { v } else { Value::Object(Default::default()) }
}

/// Cria (sem `id`) ou atualiza (com `id`).
pub fn salvar(conn: &Connection, mut f: Ficha) -> Result<Ficha, Erro> {
    conferir_tipo(&f.tipo)?;
    f.titulo = f.titulo.trim().to_string();
    f.notas = f.notas.trim().to_string();
    f.dados = objeto(f.dados);
    f.pai_id = f.pai_id.filter(|p| !p.is_empty());
    if f.titulo.is_empty() {
        return Err(Erro::Interno("falta o nome".into()));
    }
    let agora = agora_ms();
    let dados = f.dados.to_string();
    f.alterado_em = agora;
    if f.id.is_empty() {
        f.id = novo_id();
        f.criado_em = agora;
        conn.execute(
            "INSERT INTO item (id, tipo, titulo, conteudo, estado, dados, pai_id, criado_em, alterado_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
            params![f.id, f.tipo, f.titulo, f.notas, f.estado, dados, f.pai_id, agora],
        )?;
    } else {
        let n = conn.execute(
            "UPDATE item SET titulo = ?3, conteudo = ?4, estado = ?5, dados = ?6, pai_id = ?7, alterado_em = ?8
             WHERE id = ?1 AND tipo = ?2 AND excluido_em IS NULL",
            params![f.id, f.tipo, f.titulo, f.notas, f.estado, dados, f.pai_id, agora],
        )?;
        if n == 0 {
            return Err(Erro::NaoEncontrado);
        }
    }
    Ok(f)
}

/// Exclui a ficha e as que são dela (os cuidados de um pet, por exemplo).
pub fn excluir(conn: &Connection, id: &str) -> Result<(), Erro> {
    let lista = TIPOS.iter().map(|t| format!("'{t}'")).collect::<Vec<_>>().join(", ");
    conn.execute(
        &format!("UPDATE item SET excluido_em = ?2, alterado_em = ?2 WHERE (id = ?1 OR pai_id = ?1) AND excluido_em IS NULL AND tipo IN ({lista})"),
        params![id, agora_ms()],
    )?;
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;
    use crate::banco::{abrir, itens};
    use crate::cofre::cripto::nova_chave;
    use serde_json::json;

    fn banco() -> (tempfile::TempDir, Connection) {
        let pasta = tempfile::tempdir().unwrap();
        let conn = abrir(&pasta.path().join("orbita.db"), &nova_chave()).unwrap();
        (pasta, conn)
    }

    fn ficha(tipo: &str, titulo: &str) -> Ficha {
        Ficha { id: String::new(), tipo: tipo.into(), titulo: titulo.into(), notas: String::new(), estado: String::new(), dados: Value::Null, pai_id: None, criado_em: 0, alterado_em: 0 }
    }

    #[test]
    fn salva_edita_e_exclui() {
        let (_p, conn) = banco();
        let mut f = salvar(&conn, Ficha { estado: "pegar".into(), dados: json!({"secao": "Mercado", "vezes": 2}), ..ficha("compra", " Café ") }).unwrap();
        assert_eq!(f.titulo, "Café");
        assert_eq!(listar(&conn, "compra").unwrap(), vec![f.clone()]);
        f.estado = "peguei".into();
        salvar(&conn, f.clone()).unwrap();
        let lida = &listar(&conn, "compra").unwrap()[0];
        assert_eq!((lida.estado.as_str(), &lida.dados["vezes"]), ("peguei", &json!(2)));
        excluir(&conn, &f.id).unwrap();
        assert!(listar(&conn, "compra").unwrap().is_empty());
        assert!(salvar(&conn, f).is_err());
    }

    #[test]
    fn recusa_sem_nome_e_tipo_de_fora() {
        let (_p, conn) = banco();
        assert!(salvar(&conn, ficha("exame", "  ")).is_err());
        assert!(salvar(&conn, ficha("projeto", "Livro")).is_err());
        assert!(listar(&conn, "projeto").is_err());
    }

    #[test]
    fn nao_toca_em_itens_de_outros_modulos() {
        let (_p, conn) = banco();
        let ideia = itens::criar_ideia(&conn, "Uma ideia").unwrap();
        excluir(&conn, &ideia.id).unwrap();
        assert_eq!(itens::listar_ideias(&conn).unwrap().len(), 1);
        assert!(salvar(&conn, Ficha { id: ideia.id, ..ficha("compra", "Café") }).is_err());
    }

    #[test]
    fn excluir_o_pet_leva_os_cuidados_dele() {
        let (_p, conn) = banco();
        let mel = salvar(&conn, ficha("pet", "Mel")).unwrap();
        let bento = salvar(&conn, ficha("pet", "Bento")).unwrap();
        salvar(&conn, Ficha { pai_id: Some(mel.id.clone()), ..ficha("pet_cuidado", "Trocar a areia") }).unwrap();
        salvar(&conn, Ficha { pai_id: Some(bento.id), ..ficha("pet_cuidado", "Banho") }).unwrap();
        excluir(&conn, &mel.id).unwrap();
        assert_eq!(listar(&conn, "pet").unwrap().len(), 1);
        assert_eq!(listar(&conn, "pet_cuidado").unwrap()[0].titulo, "Banho");
    }
}

//! O banco em pedaços, para o navegador guardar só o que mudou.
//!
//! O banco aberto mora num bloco de memória do SQLite (o "memdb"). Guardar o bloco inteiro a cada
//! mudança tinha dois problemas: o Chrome recusa valores de mais de uns 127 MB no IndexedDB, e
//! escrever uma letra regravava todas as fotos. Aqui o SQLite passa por nós ao escrever: marcamos
//! os pedaços tocados e o navegador guarda só esses (ver `docs/decisoes/0015-guardar-em-pedacos.md`).

use std::cell::{Cell, RefCell};
use std::ffi::{c_int, c_void};
use std::ptr::NonNull;

use rusqlite::{ffi, Connection, MAIN_DB};

/// Tamanho de um pedaço. Múltiplo da página do SQLite (4 KB).
pub const PARTE: usize = 256 * 1024;
/// Folga ao crescer. Sem isto o SQLite dobra o bloco (300 MB viram 600 MB de uma vez).
const FOLGA: usize = 16 * 1024 * 1024;

thread_local! {
    static MARCAS: RefCell<Vec<bool>> = const { RefCell::new(Vec::new()) };
    static ORIGINAL: Cell<Option<&'static ffi::sqlite3_io_methods>> = const { Cell::new(None) };
    static NOSSOS: Cell<Option<&'static ffi::sqlite3_io_methods>> = const { Cell::new(None) };
    static CABEM: Cell<usize> = const { Cell::new(0) };
}

fn marcar(pos: usize, n: usize) {
    if n == 0 {
        return;
    }
    let (de, ate) = (pos / PARTE, (pos + n - 1) / PARTE);
    MARCAS.with(|m| {
        let mut m = m.borrow_mut();
        if m.len() <= ate {
            m.resize(ate + 1, false);
        }
        m[de..=ate].fill(true);
    });
}

unsafe extern "C" fn escrever(arq: *mut ffi::sqlite3_file, dados: *const c_void, n: c_int, pos: ffi::sqlite3_int64) -> c_int {
    let Some(o) = ORIGINAL.get() else { return ffi::SQLITE_IOERR };
    let fim = pos as usize + n as usize;
    if fim > CABEM.get() {
        // Vai precisar crescer: libera até um pouco adiante, em vez de dobrar.
        let mut limite = (fim + FOLGA) as ffi::sqlite3_int64;
        if let Some(controle) = o.xFileControl {
            if controle(arq, ffi::SQLITE_FCNTL_SIZE_LIMIT, (&raw mut limite).cast()) == ffi::SQLITE_OK {
                CABEM.set(limite as usize);
            }
        }
    }
    marcar(pos as usize, n as usize);
    match o.xWrite {
        Some(f) => f(arq, dados, n, pos),
        None => ffi::SQLITE_IOERR,
    }
}

unsafe extern "C" fn encurtar(arq: *mut ffi::sqlite3_file, tamanho: ffi::sqlite3_int64) -> c_int {
    let Some(o) = ORIGINAL.get() else { return ffi::SQLITE_IOERR };
    // O último pedaço que sobra muda de tamanho.
    if tamanho > 0 {
        marcar(tamanho as usize - 1, 1);
    }
    match o.xTruncate {
        Some(f) => f(arq, tamanho),
        None => ffi::SQLITE_IOERR,
    }
}

/// Um bloco do SQLite ainda sendo preenchido (o navegador entrega os pedaços aos poucos).
pub struct Bloco {
    ptr: NonNull<u8>,
    tamanho: usize,
}

impl Bloco {
    pub fn novo(tamanho: usize) -> Option<Self> {
        let ptr = unsafe { ffi::sqlite3_malloc64((tamanho + FOLGA) as u64) }.cast::<u8>();
        let ptr = NonNull::new(ptr)?;
        unsafe { ptr.as_ptr().write_bytes(0, tamanho) };
        Some(Self { ptr, tamanho })
    }
    pub fn por(&mut self, pos: usize, bytes: &[u8]) -> bool {
        if pos.checked_add(bytes.len()).is_none_or(|fim| fim > self.tamanho) {
            return false;
        }
        unsafe { self.ptr.as_ptr().add(pos).copy_from_nonoverlapping(bytes.as_ptr(), bytes.len()) };
        true
    }
}

impl Drop for Bloco {
    fn drop(&mut self) {
        unsafe { ffi::sqlite3_free(self.ptr.as_ptr().cast()) };
    }
}

fn erro(conn: &Connection, rc: c_int) -> rusqlite::Error {
    let texto = unsafe { std::ffi::CStr::from_ptr(ffi::sqlite3_errmsg(conn.handle())) }.to_string_lossy().into_owned();
    rusqlite::Error::SqliteFailure(ffi::Error::new(rc), Some(texto))
}

/// Abre o banco que está no bloco e passa a acompanhar as escritas. Começa sem nada marcado.
pub fn abrir(bloco: Bloco) -> rusqlite::Result<Connection> {
    let conn = Connection::open_in_memory()?;
    let (ptr, tamanho) = (bloco.ptr.as_ptr(), bloco.tamanho);
    std::mem::forget(bloco); // Daqui em diante o bloco é do SQLite, mesmo se falhar (FREEONCLOSE).
    let rc = unsafe {
        ffi::sqlite3_deserialize(
            conn.handle(),
            MAIN_DB.as_ptr(),
            ptr,
            tamanho as i64,
            (tamanho + FOLGA) as i64,
            (ffi::SQLITE_DESERIALIZE_FREEONCLOSE | ffi::SQLITE_DESERIALIZE_RESIZEABLE) as _,
        )
    };
    if rc != ffi::SQLITE_OK {
        return Err(erro(&conn, rc));
    }
    acompanhar(&conn, tamanho)?;
    Ok(conn)
}

fn arquivo(conn: &Connection) -> rusqlite::Result<*mut ffi::sqlite3_file> {
    let mut arq: *mut ffi::sqlite3_file = std::ptr::null_mut();
    let rc = unsafe { ffi::sqlite3_file_control(conn.handle(), MAIN_DB.as_ptr(), ffi::SQLITE_FCNTL_FILE_POINTER, (&raw mut arq).cast()) };
    if rc != ffi::SQLITE_OK || arq.is_null() {
        return Err(erro(conn, rc));
    }
    Ok(arq)
}

fn acompanhar(conn: &Connection, tamanho: usize) -> rusqlite::Result<()> {
    let arq = arquivo(conn)?;
    unsafe {
        // Os métodos do memdb são sempre os mesmos: a cópia com os nossos é feita uma vez só.
        let nossos = NOSSOS.get().unwrap_or_else(|| {
            let original: &'static ffi::sqlite3_io_methods = &*(*arq).pMethods;
            let copia = Box::leak(Box::new(ffi::sqlite3_io_methods { xWrite: Some(escrever), xTruncate: Some(encurtar), ..*original }));
            ORIGINAL.set(Some(original));
            NOSSOS.set(Some(copia));
            copia
        });
        (*arq).pMethods = nossos;
    }
    CABEM.set(tamanho + FOLGA);
    MARCAS.with(|m| m.borrow_mut().clear());
    Ok(())
}

// O tamanho e os pedaços são lidos do próprio bloco. `sqlite3_serialize` não serve: com os nossos
// métodos no lugar, ele deixa de reconhecer o bloco e copia o banco inteiro a cada chamada.
pub fn tamanho(conn: &Connection) -> rusqlite::Result<usize> {
    let (arq, mut n) = (arquivo(conn)?, 0);
    let rc = match ORIGINAL.get().and_then(|o| o.xFileSize) {
        Some(f) => unsafe { f(arq, &raw mut n) },
        None => ffi::SQLITE_IOERR,
    };
    if rc == ffi::SQLITE_OK { Ok(n as usize) } else { Err(erro(conn, rc)) }
}

/// Uma cópia do pedaço `i` (o último pode ser menor).
pub fn parte(conn: &Connection, i: usize) -> rusqlite::Result<Vec<u8>> {
    let (arq, de) = (arquivo(conn)?, i * PARTE);
    let mut bytes = vec![0u8; tamanho(conn)?.saturating_sub(de).min(PARTE)];
    if bytes.is_empty() {
        return Ok(bytes);
    }
    let rc = match ORIGINAL.get().and_then(|o| o.xRead) {
        Some(f) => unsafe { f(arq, bytes.as_mut_ptr().cast(), bytes.len() as c_int, de as i64) },
        None => ffi::SQLITE_IOERR,
    };
    if rc == ffi::SQLITE_OK { Ok(bytes) } else { Err(erro(conn, rc)) }
}

/// Marca tudo como mudado (o banco veio de outro lugar e ainda não está guardado em pedaços).
pub fn marcar_tudo(conn: &Connection) -> rusqlite::Result<()> {
    marcar(0, tamanho(conn)?);
    Ok(())
}

/// Volta a marcar pedaços que não chegaram a ser guardados.
pub fn marcar_de_novo(indices: &[u32]) {
    for &i in indices {
        marcar(i as usize * PARTE, 1);
    }
}

/// Os pedaços que mudaram desde a última vez, e limpa as marcas.
pub fn mudadas(conn: &Connection) -> rusqlite::Result<Vec<u32>> {
    let quantos = tamanho(conn)?.div_ceil(PARTE);
    Ok(MARCAS.with(|m| {
        let r = m.borrow().iter().take(quantos).enumerate().filter(|(_, &v)| v).map(|(i, _)| i as u32).collect();
        m.borrow_mut().clear();
        r
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn novo() -> Connection {
        let mut c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE t (id INTEGER PRIMARY KEY, v BLOB); INSERT INTO t (v) VALUES (x'01');").unwrap();
        let bytes = c.serialize(MAIN_DB).unwrap().to_vec();
        de_bytes(&bytes)
    }
    fn de_bytes(bytes: &[u8]) -> Connection {
        let mut b = Bloco::novo(bytes.len()).unwrap();
        for (i, p) in bytes.chunks(PARTE).enumerate() {
            assert!(b.por(i * PARTE, p));
        }
        abrir(b).unwrap()
    }
    /// Imita o navegador: aplica só os pedaços mudados por cima do que já estava guardado.
    fn guardar(c: &Connection, guardado: &mut Vec<Vec<u8>>) -> usize {
        let idx = mudadas(c).unwrap();
        guardado.resize(tamanho(c).unwrap().div_ceil(PARTE), Vec::new());
        for &i in &idx {
            guardado[i as usize] = parte(c, i as usize).unwrap();
        }
        idx.len()
    }

    #[test]
    fn so_o_que_mudou_basta_para_refazer_o_banco() {
        let mut c = novo();
        let mut g = Vec::new();
        assert_eq!(mudadas(&c).unwrap(), Vec::<u32>::new(), "recém-aberto não tem nada a guardar");
        marcar_tudo(&c).unwrap();
        guardar(&c, &mut g);
        // Cresce, apaga, encolhe e muda no meio; a cada passo o guardado tem de ser igual ao banco.
        for passo in 0..60u32 {
            match passo % 6 {
                0 | 1 => { c.execute("INSERT INTO t (v) VALUES (randomblob(?1))", [300_000 + passo * 7000]).unwrap(); }
                2 => { c.execute("UPDATE t SET v = randomblob(5000) WHERE id = (SELECT min(id) FROM t)", []).unwrap(); }
                3 => { c.execute("INSERT INTO t (v) VALUES (randomblob(40))", []).unwrap(); }
                4 => { c.execute("DELETE FROM t WHERE id = (SELECT max(id) FROM t)", []).unwrap(); }
                _ => if passo % 12 == 5 { c.execute_batch("VACUUM").unwrap() },
            }
            guardar(&c, &mut g);
            assert!(g.concat() == *c.serialize(MAIN_DB).unwrap(), "diferente no passo {passo}");
        }
        let d = de_bytes(&g.concat());
        let ok: String = d.query_row("PRAGMA integrity_check", [], |r| r.get(0)).unwrap();
        assert_eq!(ok, "ok");
        let (n, m): (i64, i64) = (c.query_row("SELECT count(*) FROM t", [], |r| r.get(0)).unwrap(), d.query_row("SELECT count(*) FROM t", [], |r| r.get(0)).unwrap());
        assert_eq!(n, m);
        assert_eq!(mudadas(&d).unwrap().len(), 0);
    }

    #[test]
    fn mudanca_pequena_guarda_poucos_pedacos() {
        let mut c = novo();
        for _ in 0..40 {
            c.execute("INSERT INTO t (v) VALUES (randomblob(1000000))", []).unwrap();
        }
        let mut g = Vec::new();
        assert!(guardar(&c, &mut g) > 150);
        c.execute("UPDATE t SET v = x'02' WHERE id = 1", []).unwrap();
        assert!(guardar(&c, &mut g) <= 3);
        assert!(g.concat() == *c.serialize(MAIN_DB).unwrap());
    }

    #[test]
    fn transacao_desfeita_e_gravacao_que_falhou() {
        let mut c = novo();
        let mut g = Vec::new();
        marcar_tudo(&c).unwrap();
        guardar(&c, &mut g);
        c.execute_batch("BEGIN; INSERT INTO t (v) VALUES (randomblob(900000)); ROLLBACK;").unwrap();
        guardar(&c, &mut g);
        assert!(g.concat() == *c.serialize(MAIN_DB).unwrap());
        c.execute("INSERT INTO t (v) VALUES (randomblob(900000))", []).unwrap();
        let perdidas = mudadas(&c).unwrap(); // o navegador não conseguiu gravar
        marcar_de_novo(&perdidas);
        guardar(&c, &mut g);
        assert!(g.concat() == *c.serialize(MAIN_DB).unwrap());
    }

    #[test]
    fn pedaco_fora_do_lugar_e_recusado() {
        let mut b = Bloco::novo(10).unwrap();
        assert!(b.por(0, &[0; 10]));
        assert!(!b.por(5, &[0; 6]));
        assert!(!b.por(usize::MAX, &[0; 2]));
        // Bytes que não são um banco: abre, mas a primeira leitura acusa.
        assert!(abrir(b).and_then(|c| c.query_row("SELECT count(*) FROM sqlite_schema", [], |r| r.get::<_, i64>(0))).is_err());
    }
}

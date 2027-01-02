//! Independent, local-only data. Never included in model settings or report exports.
use super::{open_database, AppHandle, Connection, StorageError};
use rusqlite::{params, TransactionBehavior};
use serde::Serialize;
use serde_json::Value;

#[derive(Debug, Serialize)]
pub struct Snapshot {
    revision: String,
    data: Option<String>,
}

fn read(conn: &Connection) -> Result<Snapshot, StorageError> {
    // The collection epoch also fences an empty first write across a workspace clear.
    conn.query_row(
        "SELECT m.collection_id || ':' || m.epoch || ':' || coalesce(s.updated_at, ''), s.value
         FROM task_store_metadata m LEFT JOIN settings s ON s.id='tracking.v1' WHERE m.id=1",
        [],
        |r| {
            Ok(Snapshot {
                revision: r.get(0)?,
                data: r.get(1)?,
            })
        },
    )
    .map_err(StorageError::unavailable)
}

fn write(conn: &mut Connection, revision: &str, data: &str) -> Result<String, StorageError> {
    if data.len() > 8 * 1024 * 1024 {
        return Err(StorageError::invalid(
            "Tracking data exceeds the storage limit.",
        ));
    }
    let value: Value =
        serde_json::from_str(data).map_err(|_| StorageError::invalid("Invalid tracking data."))?;
    if value["version"] != 1
        || !value["plans"].is_array()
        || !value["entries"].is_array()
        || !value.as_object().is_some_and(|obj| {
            obj.keys()
                .all(|k| matches!(k.as_str(), "version" | "plans" | "entries" | "limit"))
        })
    {
        return Err(StorageError::invalid("Invalid tracking data."));
    }
    let tx = conn
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(StorageError::unavailable)?;
    if read(&tx)?.revision != revision {
        return Err(StorageError::new(
            "storage_conflict",
            "Reload tracking before saving.",
        ));
    }
    tx.execute(
        "INSERT INTO settings(id,value,updated_at) VALUES('tracking.v1',?1,lower(hex(randomblob(16))))
         ON CONFLICT(id) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",
        params![data],
    ).map_err(StorageError::unavailable)?;
    let next = read(&tx)?.revision;
    tx.commit().map_err(StorageError::unavailable)?;
    Ok(next)
}

pub fn load(app: &AppHandle) -> Result<Snapshot, StorageError> {
    read(&open_database(app).map_err(StorageError::unavailable)?)
}

pub fn save(app: &AppHandle, revision: String, data: String) -> Result<String, StorageError> {
    write(
        &mut open_database(app).map_err(StorageError::unavailable)?,
        &revision,
        &data,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn private_state_is_separate_and_cannot_reappear_after_clear() {
        let mut db = Connection::open_in_memory().unwrap();
        super::super::initialize_schema_with_origin(&db, true).unwrap();
        db.execute("INSERT INTO settings VALUES ('global','{}','now')", [])
            .unwrap();
        let empty = read(&db).unwrap();
        assert!(empty.data.is_none());
        let body = r#"{"version":1,"plans":[],"entries":[],"limit":null}"#;
        let revision = write(&mut db, &empty.revision, body).unwrap();
        assert_eq!(read(&db).unwrap().data.as_deref(), Some(body));
        assert_eq!(
            write(&mut db, &empty.revision, body).unwrap_err().code,
            "storage_conflict"
        );
        assert!(write(&mut db, &revision, "{}").is_err());
        assert_eq!(
            db.query_row("SELECT value FROM settings WHERE id='global'", [], |r| {
                r.get::<_, String>(0)
            })
            .unwrap(),
            "{}"
        );
        super::super::clear_sql(&db).unwrap();
        db.execute("UPDATE task_store_metadata SET epoch=epoch+1", [])
            .unwrap();
        assert!(read(&db).unwrap().data.is_none());
        for old in [empty.revision, revision] {
            assert_eq!(
                write(&mut db, &old, body).unwrap_err().code,
                "storage_conflict"
            );
        }
    }
}

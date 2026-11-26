use super::{normalize_secret_id, CredentialStore};
use aes_gcm::{
    aead::{rand_core::RngCore, Aead, KeyInit, OsRng, Payload},
    Aes256Gcm, Nonce,
};
use rusqlite::{params, Connection, OpenFlags, OptionalExtension, TransactionBehavior};
use std::{
    fs::{self, File, OpenOptions},
    io::{ErrorKind, Read, Write},
    path::PathBuf,
    time::Duration,
};

pub(super) const STORE_ERROR: &str = "The application's encrypted credential store is unavailable.";

pub(crate) struct LocalCredentialStore {
    root: PathBuf,
}

impl LocalCredentialStore {
    pub(crate) fn new(app_data: PathBuf) -> Self {
        Self {
            root: app_data.join("credentials"),
        }
    }

    fn open(&self, create: bool) -> Result<Option<Connection>, String> {
        if create {
            let mut builder = fs::DirBuilder::new();
            builder.recursive(true);
            #[cfg(unix)]
            {
                use std::os::unix::fs::DirBuilderExt;
                builder.mode(0o700);
            }
            builder.create(&self.root).map_err(|_| STORE_ERROR)?;
        }
        let directory = match fs::symlink_metadata(&self.root) {
            Ok(directory) if directory.is_dir() => directory,
            Err(error) if !create && error.kind() == ErrorKind::NotFound => return Ok(None),
            _ => return Err(STORE_ERROR.into()),
        };
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if directory.permissions().mode() & 0o077 != 0 {
                return Err(STORE_ERROR.into());
            }
        }
        #[cfg(not(unix))]
        let _ = directory;

        // The OS may place app data under a symlinked parent (for example /var on macOS).
        let root = self.root.canonicalize().map_err(|_| STORE_ERROR)?;
        let path = root.join("credentials.db");
        match fs::symlink_metadata(&path) {
            Ok(metadata) if metadata.is_file() => {}
            Err(error) if error.kind() == ErrorKind::NotFound && !create => return Ok(None),
            Err(error) if error.kind() == ErrorKind::NotFound => {
                let mut options = OpenOptions::new();
                options.write(true).create_new(true);
                #[cfg(unix)]
                {
                    use std::os::unix::fs::OpenOptionsExt;
                    options.mode(0o600);
                }
                match options.open(&path) {
                    Ok(_) => {}
                    Err(error) if error.kind() == ErrorKind::AlreadyExists => {}
                    Err(_) => return Err(STORE_ERROR.into()),
                }
            }
            _ => return Err(STORE_ERROR.into()),
        }
        let conn = Connection::open_with_flags(
            path,
            OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NOFOLLOW,
        )
        .map_err(|_| STORE_ERROR)?;
        conn.busy_timeout(Duration::from_secs(5))
            .map_err(|_| STORE_ERROR)?;
        conn.execute_batch(
            "PRAGMA secure_delete=ON;
            CREATE TABLE IF NOT EXISTS credentials (
                id TEXT PRIMARY KEY,
                nonce BLOB NOT NULL CHECK(length(nonce)=12),
                ciphertext BLOB NOT NULL
            );",
        )
        .map_err(|_| STORE_ERROR)?;
        Ok(Some(conn))
    }

    fn cipher(&self, conn: &Connection, create: bool) -> Result<Aes256Gcm, String> {
        let path = self.root.join("master.key");
        let mut key = [0u8; 32];
        match fs::symlink_metadata(&path) {
            Ok(metadata) if metadata.is_file() && metadata.len() == 32 => {
                #[cfg(unix)]
                {
                    use std::os::unix::fs::PermissionsExt;
                    if metadata.permissions().mode() & 0o077 != 0 {
                        return Err(STORE_ERROR.into());
                    }
                }
                File::open(&path)
                    .and_then(|mut file| file.read_exact(&mut key))
                    .map_err(|_| STORE_ERROR)?;
            }
            Err(error) if create && error.kind() == ErrorKind::NotFound => {
                // This runs inside SQLite's immediate transaction, including across app processes.
                let has_records: bool = conn
                    .query_row("SELECT EXISTS(SELECT 1 FROM credentials)", [], |row| {
                        row.get(0)
                    })
                    .map_err(|_| STORE_ERROR)?;
                if has_records {
                    return Err(STORE_ERROR.into());
                }
                OsRng.try_fill_bytes(&mut key).map_err(|_| STORE_ERROR)?;
                let mut file =
                    tempfile::NamedTempFile::new_in(&self.root).map_err(|_| STORE_ERROR)?;
                file.write_all(&key)
                    .and_then(|_| file.as_file().sync_all())
                    .map_err(|_| STORE_ERROR)?;
                file.persist_noclobber(&path).map_err(|_| STORE_ERROR)?;
                #[cfg(unix)]
                File::open(&self.root)
                    .and_then(|directory| directory.sync_all())
                    .map_err(|_| STORE_ERROR)?;
            }
            _ => return Err(STORE_ERROR.into()),
        }
        let cipher = Aes256Gcm::new_from_slice(&key).map_err(|_| STORE_ERROR)?;
        Ok(cipher)
    }

    fn write(&self, secret_id: &str, value: &str, replace: bool) -> Result<bool, String> {
        let id = normalize_secret_id(secret_id)?;
        if value.trim().is_empty() {
            return Err("Refusing to store an empty API key.".into());
        }
        let mut conn = self.open(true)?.ok_or(STORE_ERROR)?;
        let tx = conn
            .transaction_with_behavior(TransactionBehavior::Immediate)
            .map_err(|_| STORE_ERROR)?;
        let cipher = self.cipher(&tx, true)?;
        let mut nonce = [0u8; 12];
        OsRng.try_fill_bytes(&mut nonce).map_err(|_| STORE_ERROR)?;
        let ciphertext = cipher
            .encrypt(
                Nonce::from_slice(&nonce),
                Payload {
                    msg: value.as_bytes(),
                    aad: id.as_bytes(),
                },
            )
            .map_err(|_| STORE_ERROR)?;
        let command = if replace {
            "INSERT INTO credentials VALUES (?1,?2,?3) ON CONFLICT(id) DO UPDATE SET nonce=excluded.nonce,ciphertext=excluded.ciphertext"
        } else {
            "INSERT INTO credentials VALUES (?1,?2,?3) ON CONFLICT(id) DO NOTHING"
        };
        let changed = tx
            .execute(command, params![id, nonce.as_slice(), ciphertext])
            .map_err(|_| STORE_ERROR)?;
        tx.commit().map_err(|_| STORE_ERROR)?;
        Ok(changed > 0)
    }
}

impl CredentialStore for LocalCredentialStore {
    fn get(&self, secret_id: &str) -> Result<Option<String>, String> {
        let id = normalize_secret_id(secret_id)?;
        let Some(conn) = self.open(false)? else {
            return Ok(None);
        };
        let row: Option<(Vec<u8>, Vec<u8>)> = conn
            .query_row(
                "SELECT nonce,ciphertext FROM credentials WHERE id=?1",
                [&id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()
            .map_err(|_| STORE_ERROR)?;
        let Some((nonce, ciphertext)) = row else {
            return Ok(None);
        };
        let nonce: [u8; 12] = nonce.try_into().map_err(|_| STORE_ERROR)?;
        let plaintext = self
            .cipher(&conn, false)?
            .decrypt(
                Nonce::from_slice(&nonce),
                Payload {
                    msg: &ciphertext,
                    aad: id.as_bytes(),
                },
            )
            .map_err(|_| STORE_ERROR)?;
        String::from_utf8(plaintext)
            .map(Some)
            .map_err(|_| STORE_ERROR.into())
    }

    fn set(&self, secret_id: &str, value: &str) -> Result<(), String> {
        self.write(secret_id, value, true).map(|_| ())
    }

    fn set_if_absent(&self, secret_id: &str, value: &str) -> Result<bool, String> {
        self.write(secret_id, value, false)
    }

    fn delete(&self, secret_id: &str) -> Result<(), String> {
        let id = normalize_secret_id(secret_id)?;
        if let Some(conn) = self.open(false)? {
            conn.execute("DELETE FROM credentials WHERE id=?1", [id])
                .map_err(|_| STORE_ERROR)?;
        }
        Ok(())
    }

    fn clear(&self, _provider: Option<&str>) -> Result<(), String> {
        if let Some(conn) = self.open(false)? {
            conn.execute("DELETE FROM credentials", [])
                .map_err(|_| STORE_ERROR)?;
        }
        Ok(())
    }

    fn configured(&self, secret_id: &str) -> bool {
        self.get(secret_id).is_ok_and(|secret| secret.is_some())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_ciphertext_and_reopens_with_the_same_local_key() {
        let dir = tempfile::tempdir().unwrap();
        let app_data = dir.path().to_path_buf();
        let store = LocalCredentialStore::new(app_data.clone());
        let id = "llm-provider-custom";
        let secret = "fictional-api-key-for-storage-test";

        assert_eq!(store.get(id).unwrap(), None);
        assert!(!store.root.exists());
        store.set(id, secret).unwrap();

        let reopened = LocalCredentialStore::new(app_data);
        assert!(reopened.configured(id));
        assert_eq!(reopened.get(id).unwrap().as_deref(), Some(secret));
        let read_ciphertext = || {
            reopened
                .open(false)
                .unwrap()
                .unwrap()
                .query_row(
                    "SELECT nonce,ciphertext FROM credentials WHERE id=?1",
                    [id],
                    |row| Ok((row.get::<_, Vec<u8>>(0)?, row.get::<_, Vec<u8>>(1)?)),
                )
                .unwrap()
        };
        let first = read_ciphertext();
        reopened.set(id, secret).unwrap();
        let second = read_ciphertext();
        assert_ne!(first.0, second.0);
        assert_ne!(first.1, second.1);
        for path in ["credentials.db", "master.key"] {
            let content = fs::read(reopened.root.join(path)).unwrap();
            assert!(!content
                .windows(secret.len())
                .any(|bytes| bytes == secret.as_bytes()));
        }
        reopened.set("alpha-vantage", "fictional-data-key").unwrap();
        reopened.delete("alpha-vantage").unwrap();
        assert!(!reopened.configured("alpha-vantage"));
        reopened.clear(None).unwrap();
        assert_eq!(reopened.get(id).unwrap(), None);
    }

    #[test]
    fn rejects_records_that_are_reassigned_or_missing_the_master_key() {
        let dir = tempfile::tempdir().unwrap();
        let store = LocalCredentialStore::new(dir.path().to_path_buf());
        store.set("original-id", "fictional-secret").unwrap();
        store
            .open(false)
            .unwrap()
            .unwrap()
            .execute(
                "UPDATE credentials SET id='different-id' WHERE id='original-id'",
                [],
            )
            .unwrap();
        assert!(store.get("different-id").is_err());
        let path = store.root.join("master.key");
        let key = fs::read(&path).unwrap();
        fs::remove_file(&path).unwrap();
        assert!(store.set("new-id", "fictional-replacement").is_err());
        assert!(!path.exists());
        assert_eq!(key.len(), 32);
    }

    #[test]
    fn initial_writes_from_multiple_instances_share_one_master_key() {
        let dir = tempfile::tempdir().unwrap();
        let make_store = || LocalCredentialStore::new(dir.path().to_path_buf());
        std::thread::scope(|scope| {
            let first = scope.spawn(|| make_store().set("first", "fictional-first"));
            let second = scope.spawn(|| make_store().set("second", "fictional-second"));
            first.join().unwrap().unwrap();
            second.join().unwrap().unwrap();
        });
        assert_eq!(
            make_store().get("first").unwrap().as_deref(),
            Some("fictional-first")
        );
        assert_eq!(
            make_store().get("second").unwrap().as_deref(),
            Some("fictional-second")
        );
    }
}

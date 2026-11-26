#[cfg(any(test, not(feature = "desktop-acceptance")))]
mod local;
#[cfg(any(test, not(feature = "desktop-acceptance")))]
pub(crate) use local::LocalCredentialStore;

#[cfg(not(feature = "desktop-acceptance"))]
use keyring::{Entry, Error as KeyringError};

#[cfg(not(feature = "desktop-acceptance"))]
const SERVICE_NAME: &str = "io.github.simonguo.evidenceloom";
#[cfg(not(feature = "desktop-acceptance"))]
const LEGACY_SERVICE_NAMES: &[&str] = &["io.github.simonguo.marketquorum"];
pub const ALPHA_VANTAGE_SECRET_ID: &str = "alpha-vantage";
const SUPPORTED_PROVIDERS: &[&str] = &[
    "openai",
    "anthropic",
    "google",
    "azure",
    "xai",
    "deepseek",
    "qwen",
    "qwen-cn",
    "glm",
    "glm-cn",
    "minimax",
    "minimax-cn",
    "openrouter",
];

pub trait CredentialStore {
    fn get(&self, secret_id: &str) -> Result<Option<String>, String>;
    fn set(&self, secret_id: &str, value: &str) -> Result<(), String>;
    fn delete(&self, secret_id: &str) -> Result<(), String>;
    fn configured(&self, _secret_id: &str) -> bool {
        false
    }
    fn clear(&self, current_provider: Option<&str>) -> Result<(), String> {
        for provider in SUPPORTED_PROVIDERS.iter().copied().chain(current_provider) {
            self.delete(&provider_secret_id(provider)?)?;
        }
        self.delete(ALPHA_VANTAGE_SECRET_ID)
    }
    #[cfg(any(test, not(feature = "desktop-acceptance")))]
    fn set_if_absent(&self, secret_id: &str, value: &str) -> Result<bool, String> {
        if self.get(secret_id)?.is_some() {
            return Ok(false);
        }
        self.set(secret_id, value)?;
        Ok(true)
    }
}

pub fn provider_secret_id(provider: &str) -> Result<String, String> {
    let provider = normalize_secret_id(provider)?;
    Ok(format!("llm-provider-{provider}"))
}

/// Invoked only by the explicit migration action. Ordinary credential reads,
/// saves and deletes use the application's local store.
#[cfg(not(feature = "desktop-acceptance"))]
pub(crate) fn migrate_legacy_secret(
    store: &dyn CredentialStore,
    secret_id: &str,
) -> Result<&'static str, String> {
    if store.get(secret_id)?.is_some() {
        return Ok("already_configured");
    }
    for service in std::iter::once(SERVICE_NAME).chain(LEGACY_SERVICE_NAMES.iter().copied()) {
        let entry = Entry::new(service, secret_id)
            .map_err(|_| "The previous system credential store is unavailable.")?;
        match entry.get_password() {
            Ok(value) => {
                return import_legacy_value(store, secret_id, &value, || {
                    matches!(
                        entry.delete_credential(),
                        Ok(()) | Err(KeyringError::NoEntry)
                    )
                });
            }
            Err(KeyringError::NoEntry) => {}
            Err(_) => return Err("The previous system credential could not be read.".into()),
        }
    }
    Ok("not_found")
}

#[cfg(any(test, not(feature = "desktop-acceptance")))]
fn import_legacy_value(
    store: &dyn CredentialStore,
    secret_id: &str,
    value: &str,
    remove: impl FnOnce() -> bool,
) -> Result<&'static str, String> {
    if !store.set_if_absent(secret_id, value)? {
        return Ok("already_configured");
    }
    if store.get(secret_id)?.as_deref() != Some(value) {
        return Err("The migrated credential could not be verified.".into());
    }
    Ok(if remove() { "migrated" } else { "copied" })
}

fn normalize_secret_id(value: &str) -> Result<String, String> {
    let normalized = value.trim().to_ascii_lowercase();
    if normalized.is_empty()
        || normalized.len() > 64
        || !normalized.chars().all(|character| {
            character.is_ascii_alphanumeric() || matches!(character, '-' | '_' | '.')
        })
    {
        return Err("Invalid credential identifier".to_string());
    }
    Ok(normalized)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{collections::HashMap, sync::Mutex};

    #[derive(Default)]
    struct FakeCredentialStore {
        values: Mutex<HashMap<String, String>>,
        fail_writes: bool,
    }

    impl CredentialStore for FakeCredentialStore {
        fn get(&self, secret_id: &str) -> Result<Option<String>, String> {
            Ok(self.values.lock().unwrap().get(secret_id).cloned())
        }

        fn set(&self, secret_id: &str, value: &str) -> Result<(), String> {
            if self.fail_writes {
                return Err("simulated credential-store failure".to_string());
            }
            self.values
                .lock()
                .unwrap()
                .insert(secret_id.to_string(), value.to_string());
            Ok(())
        }

        fn delete(&self, secret_id: &str) -> Result<(), String> {
            self.values.lock().unwrap().remove(secret_id);
            Ok(())
        }
    }

    #[test]
    fn fake_store_supports_secret_lifecycle_without_exposing_values() {
        let store = FakeCredentialStore::default();
        store.set("llm-provider-openai", "test-secret").unwrap();
        assert_eq!(
            store.get("llm-provider-openai").unwrap().as_deref(),
            Some("test-secret")
        );
        store.delete("llm-provider-openai").unwrap();
        assert_eq!(store.get("llm-provider-openai").unwrap(), None);
    }

    #[test]
    fn failed_writes_do_not_create_plaintext_fallbacks() {
        let store = FakeCredentialStore {
            fail_writes: true,
            ..Default::default()
        };
        assert!(store.set("llm-provider-openai", "test-secret").is_err());
        assert_eq!(store.get("llm-provider-openai").unwrap(), None);
    }

    #[test]
    fn migration_keeps_the_original_until_the_local_copy_is_verified() {
        let id = "llm-provider-openai";
        let dir = tempfile::tempdir().unwrap();
        let local = LocalCredentialStore::new(dir.path().to_path_buf());
        assert_eq!(
            import_legacy_value(&local, id, "fictional-legacy-key", || {
                assert_eq!(
                    local.get(id).unwrap().as_deref(),
                    Some("fictional-legacy-key")
                );
                false
            })
            .unwrap(),
            "copied",
        );
        assert_eq!(
            import_legacy_value(&local, id, "another-key", || panic!(
                "Must preserve original"
            ))
            .unwrap(),
            "already_configured",
        );
        let failed = FakeCredentialStore {
            fail_writes: true,
            ..Default::default()
        };
        assert!(
            import_legacy_value(&failed, id, "fictional-legacy-key", || {
                panic!("Must preserve original on failed write")
            })
            .is_err()
        );
    }

    #[test]
    fn credential_identifiers_are_normalized_and_validated() {
        assert_eq!(
            provider_secret_id(" OpenAI ").unwrap(),
            "llm-provider-openai"
        );
        assert!(provider_secret_id("../../unsafe").is_err());
        assert!(provider_secret_id("").is_err());
    }

    #[test]
    fn clearing_data_removes_all_supported_credentials() {
        let store = FakeCredentialStore::default();
        store.set("llm-provider-openai", "openai-secret").unwrap();
        store
            .set("llm-provider-anthropic", "anthropic-secret")
            .unwrap();
        store
            .set("llm-provider-custom-compatible", "custom-secret")
            .unwrap();
        store.set(ALPHA_VANTAGE_SECRET_ID, "alpha-secret").unwrap();

        store.clear(Some("custom-compatible")).unwrap();

        assert!(store.values.lock().unwrap().is_empty());
    }
}

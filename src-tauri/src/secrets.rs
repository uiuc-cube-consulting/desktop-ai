//! OS keychain access. Tokens (Supabase session, Google refresh token) live here,
//! never in localStorage.
//!
//! Windows Credential Manager stores at most 2,560 bytes per entry, and `keyring` writes
//! passwords as UTF-16, so anything over 1,280 characters is rejected. A Supabase session is
//! longer than that, so long values are split across `key#1`, `key#2`, … and `key` holds a
//! small header with the chunk count. Short values are stored as-is, exactly as before.
//!
//! Entries are filed under the app's bundle identifier, so a staging build
//! (`org.cubeconsulting.desktop-ai.staging`) never reads or overwrites production's sign-in.

/// Characters per chunk. 1,000 UTF-16 units = 2,000 bytes, under Windows' 2,560-byte limit.
const CHUNK_UNITS: usize = 1_000;
/// Starts the header entry. A control character, so no JSON or token value begins with it.
const HEADER_PREFIX: &str = "\u{1f}cube-chunks:v1:";

/// The keychain operations chunking needs, so the logic can be tested without a real keychain.
trait Store {
    fn get(&self, key: &str) -> Result<Option<String>, String>;
    fn set(&self, key: &str, value: &str) -> Result<(), String>;
    fn delete(&self, key: &str) -> Result<(), String>;
}

/// The OS keychain, under one service name (the app's bundle identifier).
struct Keychain<'a> {
    service: &'a str,
}

impl Keychain<'_> {
    fn entry(&self, key: &str) -> Result<keyring::Entry, String> {
        keyring::Entry::new(self.service, key).map_err(|e| e.to_string())
    }
}

impl Store for Keychain<'_> {
    fn get(&self, key: &str) -> Result<Option<String>, String> {
        match self.entry(key)?.get_password() {
            Ok(v) => Ok(Some(v)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(e.to_string()),
        }
    }

    fn set(&self, key: &str, value: &str) -> Result<(), String> {
        self.entry(key)?
            .set_password(value)
            .map_err(|e| e.to_string())
    }

    fn delete(&self, key: &str) -> Result<(), String> {
        match self.entry(key)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(e.to_string()),
        }
    }
}

fn chunk_key(key: &str, i: usize) -> String {
    format!("{key}#{i}")
}

/// The chunk count if `stored` is a header, otherwise None (a plain value).
fn parse_header(stored: &str) -> Option<usize> {
    stored.strip_prefix(HEADER_PREFIX)?.parse().ok()
}

/// Splits on character boundaries into pieces of at most `CHUNK_UNITS` UTF-16 units.
fn split_utf16(value: &str) -> Vec<String> {
    let mut chunks = Vec::new();
    let mut current = String::new();
    let mut units = 0;
    for c in value.chars() {
        if units + c.len_utf16() > CHUNK_UNITS {
            chunks.push(std::mem::take(&mut current));
            units = 0;
        }
        current.push(c);
        units += c.len_utf16();
    }
    if !current.is_empty() {
        chunks.push(current);
    }
    chunks
}

fn needs_chunking(value: &str) -> bool {
    value.encode_utf16().count() > CHUNK_UNITS || value.starts_with(HEADER_PREFIX)
}

fn chunk_count(store: &impl Store, key: &str) -> Result<usize, String> {
    Ok(store
        .get(key)?
        .as_deref()
        .and_then(parse_header)
        .unwrap_or(0))
}

fn delete_chunks(store: &impl Store, key: &str, from: usize, to: usize) -> Result<(), String> {
    for i in from..=to {
        store.delete(&chunk_key(key, i))?;
    }
    Ok(())
}

fn read(store: &impl Store, key: &str) -> Result<Option<String>, String> {
    let Some(stored) = store.get(key)? else {
        return Ok(None);
    };
    let Some(n) = parse_header(&stored) else {
        return Ok(Some(stored));
    };
    let mut value = String::new();
    for i in 1..=n {
        match store.get(&chunk_key(key, i))? {
            Some(part) => value.push_str(&part),
            // A missing chunk means a write was interrupted: treat it as signed out.
            None => return Ok(None),
        }
    }
    Ok(Some(value))
}

fn write(store: &impl Store, key: &str, value: &str) -> Result<(), String> {
    let old = chunk_count(store, key)?;
    if !needs_chunking(value) {
        store.set(key, value)?;
        return delete_chunks(store, key, 1, old);
    }
    let chunks = split_utf16(value);
    for (i, part) in chunks.iter().enumerate() {
        store.set(&chunk_key(key, i + 1), part)?;
    }
    // Header last, so a reader never sees a header pointing at chunks not yet written.
    store.set(key, &format!("{HEADER_PREFIX}{}", chunks.len()))?;
    delete_chunks(store, key, chunks.len() + 1, old)
}

fn remove(store: &impl Store, key: &str) -> Result<(), String> {
    let n = chunk_count(store, key)?;
    delete_chunks(store, key, 1, n)?;
    store.delete(key)
}

fn keychain(app: &tauri::AppHandle) -> Keychain<'_> {
    Keychain {
        service: &app.config().identifier,
    }
}

#[tauri::command]
pub fn secret_get(app: tauri::AppHandle, key: String) -> Result<Option<String>, String> {
    read(&keychain(&app), &key)
}

#[tauri::command]
pub fn secret_set(app: tauri::AppHandle, key: String, value: String) -> Result<(), String> {
    write(&keychain(&app), &key, &value)
}

#[tauri::command]
pub fn secret_delete(app: tauri::AppHandle, key: String) -> Result<(), String> {
    remove(&keychain(&app), &key)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;
    use std::collections::BTreeMap;

    /// Behaves like Credential Manager: rejects values over 2,560 bytes of UTF-16.
    #[derive(Default)]
    struct FakeStore(RefCell<BTreeMap<String, String>>);

    impl Store for FakeStore {
        fn get(&self, key: &str) -> Result<Option<String>, String> {
            Ok(self.0.borrow().get(key).cloned())
        }
        fn set(&self, key: &str, value: &str) -> Result<(), String> {
            if value.encode_utf16().count() * 2 > 2_560 {
                return Err("TooLong".into());
            }
            self.0.borrow_mut().insert(key.into(), value.into());
            Ok(())
        }
        fn delete(&self, key: &str) -> Result<(), String> {
            self.0.borrow_mut().remove(key);
            Ok(())
        }
    }

    impl FakeStore {
        fn keys(&self) -> Vec<String> {
            self.0.borrow().keys().cloned().collect()
        }
    }

    fn session(len: usize) -> String {
        let body: String = "eyJhbGciOiJIUzI1NiJ9.é€"
            .chars()
            .cycle()
            .take(len)
            .collect();
        format!("{{\"access_token\":\"{body}\"}}")
    }

    #[test]
    fn short_values_are_stored_as_is() {
        let s = FakeStore::default();
        write(&s, "google:refresh", "1//0abc").unwrap();
        assert_eq!(s.keys(), vec!["google:refresh"]);
        assert_eq!(
            read(&s, "google:refresh").unwrap().as_deref(),
            Some("1//0abc")
        );
    }

    #[test]
    fn long_values_round_trip_through_chunks_that_fit_windows() {
        let s = FakeStore::default();
        let v = session(4_500);
        write(&s, "supabase:sb-auth", &v).unwrap();
        assert!(s.keys().len() > 2);
        assert_eq!(read(&s, "supabase:sb-auth").unwrap(), Some(v));
    }

    #[test]
    fn chunks_never_split_a_character() {
        let v: String = "a€😀".repeat(900);
        let parts = split_utf16(&v);
        assert!(parts
            .iter()
            .all(|p| p.encode_utf16().count() <= CHUNK_UNITS));
        assert_eq!(parts.concat(), v);
    }

    #[test]
    fn shrinking_a_value_removes_leftover_chunks() {
        let s = FakeStore::default();
        write(&s, "k", &session(4_500)).unwrap();
        write(&s, "k", &session(1_500)).unwrap();
        assert_eq!(s.keys(), vec!["k", "k#1", "k#2"]);
        write(&s, "k", "short").unwrap();
        assert_eq!(s.keys(), vec!["k"]);
        assert_eq!(read(&s, "k").unwrap().as_deref(), Some("short"));
    }

    #[test]
    fn delete_removes_every_chunk() {
        let s = FakeStore::default();
        write(&s, "k", &session(3_000)).unwrap();
        write(&s, "other", "keep").unwrap();
        remove(&s, "k").unwrap();
        assert_eq!(s.keys(), vec!["other"]);
        assert_eq!(read(&s, "k").unwrap(), None);
    }

    #[test]
    fn a_missing_chunk_reads_as_signed_out() {
        let s = FakeStore::default();
        write(&s, "k", &session(3_000)).unwrap();
        s.delete("k#2").unwrap();
        assert_eq!(read(&s, "k").unwrap(), None);
    }

    #[test]
    fn a_value_that_looks_like_a_header_is_chunked_not_misread() {
        let s = FakeStore::default();
        let tricky = format!("{HEADER_PREFIX}3");
        write(&s, "k", &tricky).unwrap();
        assert_eq!(read(&s, "k").unwrap(), Some(tricky));
    }

    #[test]
    fn values_written_before_chunking_still_read() {
        let s = FakeStore::default();
        s.set("k", "{\"old\":true}").unwrap();
        assert_eq!(read(&s, "k").unwrap().as_deref(), Some("{\"old\":true}"));
    }

    /// Uses the real OS keychain, so it's opt-in: `cargo test -- --ignored real_keychain`.
    /// Run it on Windows to confirm long values fit Credential Manager.
    #[test]
    #[ignore]
    fn real_keychain_round_trip() {
        let kc = Keychain {
            service: "org.cubeconsulting.desktop-ai.test",
        };
        let key = "test:chunking-round-trip";
        let v = session(5_000);
        write(&kc, key, &v).unwrap();
        assert_eq!(read(&kc, key).unwrap(), Some(v));
        write(&kc, key, "short").unwrap();
        assert_eq!(read(&kc, key).unwrap().as_deref(), Some("short"));
        assert_eq!(kc.get(&chunk_key(key, 1)).unwrap(), None);
        remove(&kc, key).unwrap();
        assert_eq!(read(&kc, key).unwrap(), None);
    }
}

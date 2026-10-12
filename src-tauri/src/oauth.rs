//! One-shot loopback listener for the desktop OAuth redirect (RFC 8252).
//!
//! Flow: the frontend calls `oauth_listen`, which binds 127.0.0.1 on the first free port
//! from a fixed list (Google "Desktop app" clients accept any loopback port, but a fixed
//! list keeps things predictable) and returns the port. A background thread waits for
//! exactly one request, emits `oauth://callback` with the full redirect URL, replies with
//! a small "you can close this tab" page, then shuts down.

use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::time::Duration;
use tauri::Emitter;

const PORTS: [u16; 4] = [53682, 53683, 53684, 53685];
const TIMEOUT: Duration = Duration::from_secs(300);

const DONE_PAGE: &str = "<!doctype html><html><body style=\"font-family:system-ui;padding:3rem\">\
<h2>Signed in to CUBE Desktop AI</h2><p>You can close this tab and return to the app.</p>\
</body></html>";

#[tauri::command]
pub fn oauth_listen(app: tauri::AppHandle) -> Result<u16, String> {
    let (listener, port) = PORTS
        .iter()
        .find_map(|p| TcpListener::bind(("127.0.0.1", *p)).ok().map(|l| (l, *p)))
        .ok_or("No free loopback port for sign-in. Close other copies of the app and retry.")?;

    std::thread::spawn(move || {
        // Non-blocking accept + polling so the thread (and the port) are released after TIMEOUT.
        let _ = listener.set_nonblocking(true);
        let deadline = std::time::Instant::now() + TIMEOUT;
        // Accept until we see the callback path; ignore stray requests like /favicon.ico.
        while std::time::Instant::now() < deadline {
            let mut stream = match listener.accept() {
                Ok((s, _)) => s,
                Err(_) => {
                    std::thread::sleep(Duration::from_millis(100));
                    continue;
                }
            };
            let _ = stream.set_nonblocking(false);
            let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
            let mut line = String::new();
            if BufReader::new(&stream).read_line(&mut line).is_err() {
                continue;
            }
            // "GET /callback?code=...&state=... HTTP/1.1"
            let target = line.split_whitespace().nth(1).unwrap_or("/").to_string();
            if !target.starts_with("/callback") {
                let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\n\r\n");
                continue;
            }
            let body = DONE_PAGE;
            let _ = write!(
                stream,
                "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                body.len(),
                body
            );
            let _ = app.emit("oauth://callback", format!("http://127.0.0.1:{port}{target}"));
            return;
        }
        let _ = app.emit("oauth://timeout", ());
    });

    Ok(port)
}

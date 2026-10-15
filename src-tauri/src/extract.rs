//! Text extraction for Drive files Google can't export as text for us: PDF, Word (.docx),
//! PowerPoint (.pptx) and Excel (.xlsx, which is also how Google Sheets are exported so that
//! every tab is read). Runs on the laptop, on a background thread; nothing is uploaded.
//!
//! The frontend downloads the file with the user's own Drive token and sends the raw bytes
//! here (`invoke('extract_document', bytes, { headers: { format } })`).

use quick_xml::escape::resolve_predefined_entity;
use quick_xml::events::Event;
use quick_xml::Reader;
use std::io::{Cursor, Read};

/// Stop after this much text: the prompt only ever uses a few thousand characters per file.
const MAX_TEXT_CHARS: usize = 400_000;
/// Refuse to inflate any single zip entry past this (zip-bomb guard).
const MAX_XML_BYTES: u64 = 30 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Format {
    Pdf,
    Docx,
    Pptx,
    Xlsx,
}

impl Format {
    fn parse(s: &str) -> Result<Self, String> {
        match s {
            "pdf" => Ok(Self::Pdf),
            "docx" => Ok(Self::Docx),
            "pptx" => Ok(Self::Pptx),
            "xlsx" => Ok(Self::Xlsx),
            other => Err(format!("Unsupported document format: {other}")),
        }
    }
}

/// Extract plain text. An empty string means "no text in this file" (e.g. a scanned PDF).
pub fn extract(bytes: &[u8], format: Format) -> Result<String, String> {
    let text = match format {
        Format::Pdf => extract_pdf(bytes)?,
        Format::Docx => {
            let mut zip = open_zip(bytes)?;
            xml_text(&read_entry(&mut zip, "word/document.xml")?, b"t", b"p")
        }
        Format::Pptx => extract_pptx(bytes)?,
        Format::Xlsx => extract_xlsx(bytes)?,
    };
    Ok(tidy(&text))
}

fn extract_pdf(bytes: &[u8]) -> Result<String, String> {
    // pdf-extract can panic on unusual PDFs; one odd file must not take the app down.
    let bytes = bytes.to_vec();
    match std::panic::catch_unwind(move || pdf_extract::extract_text_from_mem(&bytes)) {
        Ok(Ok(text)) => Ok(text),
        Ok(Err(e)) => Err(format!("Couldn't read this PDF: {e}")),
        Err(_) => Err("Couldn't read this PDF (unusual format).".into()),
    }
}

fn extract_pptx(bytes: &[u8]) -> Result<String, String> {
    let mut zip = open_zip(bytes)?;
    // Slides are ppt/slides/slide<N>.xml; zip order isn't slide order, so sort by N.
    let mut slides: Vec<(u32, String)> = zip
        .file_names()
        .filter_map(|name| {
            let n = name
                .strip_prefix("ppt/slides/slide")?
                .strip_suffix(".xml")?
                .parse()
                .ok()?;
            Some((n, name.to_string()))
        })
        .collect();
    slides.sort();
    let mut out = String::new();
    for (n, name) in slides {
        let text = xml_text(&read_entry(&mut zip, &name)?, b"t", b"p");
        if text.trim().is_empty() {
            continue;
        }
        out.push_str(&format!("Slide {n}:\n{}\n\n", text.trim()));
        if out.len() > MAX_TEXT_CHARS {
            break;
        }
    }
    Ok(out)
}

/// Rows per sheet; spreadsheets can be huge and the prompt only uses a few thousand chars.
const MAX_ROWS_PER_SHEET: usize = 2_000;

/// Every sheet, in tab order, as "Sheet: <name>" followed by one line per row
/// (cells separated by " | "). Shared strings and inline strings are resolved.
fn extract_xlsx(bytes: &[u8]) -> Result<String, String> {
    let mut zip = open_zip(bytes)?;
    let workbook = read_entry(&mut zip, "xl/workbook.xml")?;
    let rels = read_entry(&mut zip, "xl/_rels/workbook.xml.rels")?;
    let shared = if zip.index_for_name("xl/sharedStrings.xml").is_some() {
        shared_strings(&read_entry(&mut zip, "xl/sharedStrings.xml")?)
    } else {
        Vec::new()
    };
    let targets: std::collections::HashMap<String, String> = elements(&rels, b"Relationship")
        .into_iter()
        .filter_map(|a| Some((a.get("Id")?.clone(), a.get("Target")?.clone())))
        .collect();
    let mut out = String::new();
    for sheet in elements(&workbook, b"sheet") {
        let (Some(name), Some(id)) = (sheet.get("name"), sheet.get("id")) else {
            continue;
        };
        let Some(target) = targets.get(id) else {
            continue;
        };
        let path = match target.strip_prefix('/') {
            Some(abs) => abs.to_string(),
            None => format!("xl/{target}"),
        };
        let rows = sheet_rows(&read_entry(&mut zip, &path)?, &shared);
        if rows.is_empty() {
            continue;
        }
        out.push_str(&format!("Sheet: {name}\n"));
        for row in rows {
            out.push_str(&row);
            out.push('\n');
        }
        out.push('\n');
        if out.len() > MAX_TEXT_CHARS {
            break;
        }
    }
    Ok(out)
}

/// Attributes (by local name) of every `<…:tag …>` element.
fn elements(xml: &[u8], tag: &[u8]) -> Vec<std::collections::HashMap<String, String>> {
    let mut reader = Reader::from_reader(xml);
    let mut buf = Vec::new();
    let mut out = Vec::new();
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) | Ok(Event::Empty(e)) if e.local_name().as_ref() == tag => {
                let attrs = e
                    .attributes()
                    .flatten()
                    .filter_map(|a| {
                        let key = String::from_utf8_lossy(a.key.local_name().as_ref()).into_owned();
                        Some((key, a.unescape_value().ok()?.into_owned()))
                    })
                    .collect();
                out.push(attrs);
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    out
}

/// xl/sharedStrings.xml: the text of each `<si>` (rich text runs joined).
fn shared_strings(xml: &[u8]) -> Vec<String> {
    let mut reader = Reader::from_reader(xml);
    let mut buf = Vec::new();
    let mut out = Vec::new();
    let mut current: Option<String> = None;
    let mut in_t = false;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => match e.local_name().as_ref() {
                b"si" => current = Some(String::new()),
                b"t" => in_t = true,
                _ => {}
            },
            Ok(Event::End(e)) => match e.local_name().as_ref() {
                b"si" => out.push(current.take().unwrap_or_default()),
                b"t" => in_t = false,
                _ => {}
            },
            Ok(Event::Text(t)) if in_t => {
                if let (Some(c), Ok(s)) = (current.as_mut(), t.decode()) {
                    c.push_str(&s);
                }
            }
            Ok(Event::GeneralRef(r)) if in_t => {
                if let Some(c) = current.as_mut() {
                    push_entity(c, &r);
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    out
}

/// One string per non-empty row: cell values in column order, joined with " | ".
fn sheet_rows(xml: &[u8], shared: &[String]) -> Vec<String> {
    let mut reader = Reader::from_reader(xml);
    let mut buf = Vec::new();
    let mut rows = Vec::new();
    let mut row: Vec<String> = Vec::new();
    let mut cell_type = String::new();
    let mut value = String::new();
    let mut in_value = false;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => match e.local_name().as_ref() {
                b"row" => row.clear(),
                b"c" => {
                    cell_type = e
                        .attributes()
                        .flatten()
                        .find(|a| a.key.local_name().as_ref() == b"t")
                        .and_then(|a| a.unescape_value().ok().map(|v| v.into_owned()))
                        .unwrap_or_default();
                    value.clear();
                }
                b"v" | b"t" => in_value = true,
                _ => {}
            },
            Ok(Event::End(e)) => match e.local_name().as_ref() {
                b"v" | b"t" => in_value = false,
                b"c" => {
                    let v = if cell_type == "s" {
                        value
                            .trim()
                            .parse::<usize>()
                            .ok()
                            .and_then(|i| shared.get(i).cloned())
                            .unwrap_or_default()
                    } else {
                        value.trim().to_string()
                    };
                    row.push(v);
                }
                b"row" => {
                    while row.last().is_some_and(|c| c.is_empty()) {
                        row.pop();
                    }
                    if !row.is_empty() {
                        rows.push(row.join(" | "));
                        if rows.len() >= MAX_ROWS_PER_SHEET {
                            break;
                        }
                    }
                }
                _ => {}
            },
            Ok(Event::Text(t)) if in_value => {
                if let Ok(s) = t.decode() {
                    value.push_str(&s);
                }
            }
            Ok(Event::GeneralRef(r)) if in_value => push_entity(&mut value, &r),
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    rows
}

fn push_entity(out: &mut String, r: &quick_xml::events::BytesRef) {
    if let Ok(Some(c)) = r.resolve_char_ref() {
        out.push(c);
    } else if let Ok(name) = r.decode() {
        out.push_str(resolve_predefined_entity(&name).unwrap_or(""));
    }
}

fn open_zip(bytes: &[u8]) -> Result<zip::ZipArchive<Cursor<&[u8]>>, String> {
    zip::ZipArchive::new(Cursor::new(bytes))
        .map_err(|_| "This file isn't a valid Word/PowerPoint document.".to_string())
}

fn read_entry(zip: &mut zip::ZipArchive<Cursor<&[u8]>>, name: &str) -> Result<Vec<u8>, String> {
    let entry = zip
        .by_name(name)
        .map_err(|_| format!("This document has no {name}."))?;
    let mut buf = Vec::new();
    entry
        .take(MAX_XML_BYTES + 1)
        .read_to_end(&mut buf)
        .map_err(|e| format!("Couldn't unzip the document: {e}"))?;
    if buf.len() as u64 > MAX_XML_BYTES {
        return Err("This document is too large to read.".into());
    }
    Ok(buf)
}

/// Text inside `<…:text_tag>` elements, with a newline after each `<…:para_tag>` and a tab
/// for `<…:tab/>`. Works for WordprocessingML (`w:t`, `w:p`) and DrawingML (`a:t`, `a:p`).
fn xml_text(xml: &[u8], text_tag: &[u8], para_tag: &[u8]) -> String {
    let mut reader = Reader::from_reader(xml);
    let mut buf = Vec::new();
    let mut out = String::new();
    let mut in_text = false;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) if e.local_name().as_ref() == text_tag => in_text = true,
            Ok(Event::End(e)) if e.local_name().as_ref() == text_tag => in_text = false,
            Ok(Event::End(e)) if e.local_name().as_ref() == para_tag => out.push('\n'),
            Ok(Event::Empty(e)) if e.local_name().as_ref() == b"tab" => out.push('\t'),
            Ok(Event::Empty(e)) if e.local_name().as_ref() == b"br" => out.push('\n'),
            Ok(Event::Text(t)) if in_text => {
                if let Ok(s) = t.decode() {
                    out.push_str(&s);
                }
            }
            Ok(Event::GeneralRef(r)) if in_text => push_entity(&mut out, &r),
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        if out.len() > MAX_TEXT_CHARS {
            break;
        }
        buf.clear();
    }
    out
}

/// Normalise whitespace: trim lines, collapse runs of blank lines, cap the length.
fn tidy(text: &str) -> String {
    let mut out = String::new();
    let mut blank = 0;
    for line in text.lines() {
        let line = line.split_whitespace().collect::<Vec<_>>().join(" ");
        if line.is_empty() {
            blank += 1;
            if blank > 1 {
                continue;
            }
        } else {
            blank = 0;
        }
        out.push_str(&line);
        out.push('\n');
        if out.len() > MAX_TEXT_CHARS {
            break;
        }
    }
    let trimmed = out.trim();
    match trimmed.char_indices().nth(MAX_TEXT_CHARS) {
        Some((i, _)) => trimmed[..i].to_string(),
        None => trimmed.to_string(),
    }
}

/// Raw bytes in, text out. Extraction runs on a blocking thread so big PDFs don't stall IPC.
#[tauri::command]
pub async fn extract_document(request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let format = request
        .headers()
        .get("format")
        .and_then(|v| v.to_str().ok())
        .ok_or_else(|| "Missing document format".to_string())
        .and_then(Format::parse)?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected the file's bytes".into());
    };
    let bytes = bytes.clone();
    tauri::async_runtime::spawn_blocking(move || extract(&bytes, format))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture(name: &str) -> Vec<u8> {
        let path = format!(
            "{}/../src/features/15-drive-file-extraction/fixtures/{name}",
            env!("CARGO_MANIFEST_DIR")
        );
        std::fs::read(&path).unwrap_or_else(|e| panic!("{path}: {e}"))
    }

    #[test]
    fn reads_a_pdf() {
        let text = extract(&fixture("sample.pdf"), Format::Pdf).unwrap();
        assert!(text.contains("Acme wants to open 5 stores"), "{text}");
        assert!(text.contains("Champaign-Urbana"), "{text}");
    }

    #[test]
    fn a_pdf_without_a_text_layer_gives_empty_text() {
        assert_eq!(extract(&fixture("scanned.pdf"), Format::Pdf).unwrap(), "");
    }

    #[test]
    fn reads_a_docx_with_paragraphs_and_entities() {
        let text = extract(&fixture("sample.docx"), Format::Docx).unwrap();
        assert!(text.contains("Market sizing memo"), "{text}");
        assert!(text.contains("TAM is $1.2B & growing"), "{text}");
        assert!(
            text.contains("\nRecommendation: open in Urbana first"),
            "{text}"
        );
    }

    #[test]
    fn reads_pptx_slides_in_order() {
        let text = extract(&fixture("sample.pptx"), Format::Pptx).unwrap();
        let s1 = text.find("Slide 1:").unwrap();
        let s2 = text.find("Slide 2:").unwrap();
        let s10 = text.find("Slide 10:").unwrap();
        assert!(s1 < s2 && s2 < s10, "{text}");
        assert!(text.contains("Kickoff agenda"), "{text}");
        assert!(text.contains("Next steps"), "{text}");
    }

    #[test]
    fn reads_every_sheet_of_an_xlsx_in_tab_order() {
        let text = extract(&fixture("sample.xlsx"), Format::Xlsx).unwrap();
        let budget = text.find("Sheet: Budget").unwrap();
        let sites = text.find("Sheet: Sites").unwrap();
        assert!(budget < sites, "{text}");
        assert!(text.contains("Item | Cost"), "{text}");
        assert!(text.contains("Rent & utilities | 4200"), "{text}");
        assert!(text.contains("Urbana | Downtown | inline note"), "{text}");
    }

    #[test]
    fn garbage_is_an_error_not_a_panic() {
        assert!(extract(b"not a pdf", Format::Pdf).is_err());
        assert!(extract(b"not a zip", Format::Docx).is_err());
        assert!(extract(b"not a zip", Format::Pptx).is_err());
        assert!(extract(b"not a zip", Format::Xlsx).is_err());
    }

    #[test]
    fn tidy_collapses_blank_lines_and_spaces() {
        assert_eq!(tidy("  a   b \n\n\n\n c \n"), "a b\n\nc");
    }

    /// Through real Tauri IPC (mock runtime): raw bytes in the body, the format in a header,
    /// exactly as `extractDocument()` in src/lib/native.ts sends them.
    #[test]
    #[cfg(not(windows))] // see the dev-dependency note in Cargo.toml
    fn ipc_takes_raw_bytes_and_a_format_header() {
        let app = tauri::test::mock_builder()
            .invoke_handler(tauri::generate_handler![extract_document])
            // The real config + capabilities, so this also checks the shipped permissions.
            .build(crate::context())
            .unwrap();
        let webview = tauri::WebviewWindowBuilder::new(&app, "main", Default::default())
            .build()
            .unwrap();
        let call = |format: Option<&str>| {
            let mut headers = tauri::http::HeaderMap::new();
            if let Some(f) = format {
                headers.insert("format", f.parse().unwrap());
            }
            tauri::test::get_ipc_response(
                &webview,
                tauri::webview::InvokeRequest {
                    cmd: "extract_document".into(),
                    callback: tauri::ipc::CallbackFn(0),
                    error: tauri::ipc::CallbackFn(1),
                    // The app's own origin on macOS/Linux.
                    url: "tauri://localhost".parse().unwrap(),
                    body: tauri::ipc::InvokeBody::Raw(fixture("sample.docx")),
                    headers,
                    invoke_key: tauri::test::INVOKE_KEY.to_string(),
                },
            )
        };
        let text: String = call(Some("docx")).unwrap().deserialize().unwrap();
        assert!(text.contains("Market sizing memo"), "{text}");
        assert!(call(None).is_err());
        assert!(call(Some("xlsx")).is_err());
    }

    /// Debug a real file: `EXTRACT_FILE=~/Downloads/deck.pptx cargo test -- --ignored extract_file --nocapture`
    #[test]
    #[ignore]
    fn extract_file_from_env() {
        // Skips quietly when unset: CI runs ignored tests too (for the real keychain test).
        let Ok(path) = std::env::var("EXTRACT_FILE") else {
            return;
        };
        let format = match path.rsplit('.').next() {
            Some("pdf") => Format::Pdf,
            Some("docx") => Format::Docx,
            Some("pptx") => Format::Pptx,
            Some("xlsx") => Format::Xlsx,
            other => panic!("unknown extension {other:?}"),
        };
        let text = extract(&std::fs::read(&path).unwrap(), format).unwrap();
        println!(
            "{} chars\n---\n{}",
            text.len(),
            &text[..text.len().min(1500)]
        );
    }
}

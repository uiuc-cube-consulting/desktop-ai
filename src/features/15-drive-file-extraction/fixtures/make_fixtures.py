"""Regenerates the tiny test documents in this folder (fake content only).

Run: python3 make_fixtures.py
"""
import zipfile

def pdf(path, content_stream):
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(content_stream) + content_stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    ]
    out = b"%PDF-1.4\n"
    offsets = []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    for off in offsets:
        out += b"%010d 00000 n \n" % off
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
    open(path, "wb").write(out)

pdf("sample.pdf", b"BT /F1 12 Tf 72 720 Td (Engagement overview \\(FAKE\\)) Tj 0 -18 Td "
    b"(Acme wants to open 5 stores in Champaign-Urbana by 2028.) Tj ET")
# A "scan": drawing only, no text layer.
pdf("scanned.pdf", b"0.5 g 72 600 200 100 re f")

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
def para(*runs):
    return "<w:p>" + "".join(f'<w:r><w:t xml:space="preserve">{r}</w:t></w:r>' for r in runs) + "</w:p>"
doc = (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W}><w:body>'
       + para("Market sizing memo (FAKE)")
       + para("TAM is $1.2B ", "&amp; growing")
       + para("Recommendation: ", "open in Urbana first")
       + "</w:body></w:document>")
with zipfile.ZipFile("sample.docx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    z.writestr("word/document.xml", doc)

A = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
def slide(*paras):
    body = "".join(f"<a:p><a:r><a:t>{t}</a:t></a:r></a:p>" for t in paras)
    return f'<?xml version="1.0"?><p:sld {A}><p:cSld><p:spTree><p:sp><p:txBody>{body}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
with zipfile.ZipFile("sample.pptx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
    # Written out of order on purpose: slide 10 must come after slide 2.
    z.writestr("ppt/slides/slide10.xml", slide("Next steps", "Send the survey"))
    z.writestr("ppt/slides/slide1.xml", slide("Kickoff agenda (FAKE)", "Goals and timeline"))
    z.writestr("ppt/slides/slide2.xml", slide("Competitors", "Three regional chains"))

# A workbook with two tabs (as Google Sheets exports them). Tab order comes from
# workbook.xml, not from the sheet file names: "Budget" is sheet2.xml on purpose.
S = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
R = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
with zipfile.ZipFile("sample.xlsx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>')
    z.writestr("xl/workbook.xml", f'<?xml version="1.0"?><workbook {S} {R}><sheets>'
               '<sheet name="Budget" sheetId="1" r:id="rId2"/><sheet name="Sites" sheetId="2" r:id="rId1"/>'
               '</sheets></workbook>')
    z.writestr("xl/_rels/workbook.xml.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
               '<Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/>'
               '<Relationship Id="rId2" Type="worksheet" Target="/xl/worksheets/sheet2.xml"/></Relationships>')
    z.writestr("xl/sharedStrings.xml", f'<?xml version="1.0"?><sst {S}>'
               '<si><t>Item</t></si><si><t>Cost</t></si><si><r><t>Rent </t></r><r><t>&amp; utilities</t></r></si>'
               '<si><t>City</t></si><si><t>Area</t></si></sst>')
    z.writestr("xl/worksheets/sheet2.xml", f'<?xml version="1.0"?><worksheet {S}><sheetData>'
               '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>'
               '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>4200</v></c></row>'
               '<row r="3"></row></sheetData></worksheet>')
    z.writestr("xl/worksheets/sheet1.xml", f'<?xml version="1.0"?><worksheet {S}><sheetData>'
               '<row r="1"><c r="A1" t="s"><v>3</v></c><c r="B1" t="s"><v>4</v></c></row>'
               '<row r="2"><c r="A2" t="inlineStr"><is><t>Urbana</t></is></c><c r="B2" t="inlineStr"><is><t>Downtown</t></is></c>'
               '<c r="C2" t="inlineStr"><is><t>inline note</t></is></c></row></sheetData></worksheet>')

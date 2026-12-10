import zlib from "zlib";

function escapePdfText(text) {
  return String(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function createValidPdfBuffer(title, lines) {
  const safeTitle = escapePdfText(title);
  const contentLines = [
    "BT",
    "/F1 16 Tf",
    "50 760 Td",
    `(${safeTitle}) Tj`,
    "/F1 10 Tf",
    "0 -22 Td",
    "(ClyverVault | Simulasi Dokumen Akademik Universitas Pamulang 2026/2027) Tj",
    "0 -26 Td",
  ];

  for (const line of lines) {
    contentLines.push(`(${escapePdfText(line)}) Tj`);
    contentLines.push("0 -18 Td");
  }
  contentLines.push("ET");

  const streamContent = contentLines.join("\n");
  const streamBytes = Buffer.from(streamContent, "utf8");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const chunks = [Buffer.from("%PDF-1.4\n", "ascii")];
  const offsets = [0];
  let currentOffset = chunks[0].length;

  for (const obj of objects) {
    offsets.push(currentOffset);
    const buf = Buffer.from(obj, "utf8");
    chunks.push(buf);
    currentOffset += buf.length;
  }

  const xrefStart = currentOffset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xref + trailer, "ascii"));
  return Buffer.concat(chunks);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const rawBuf = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(String(entry.data), "utf8");
    const deflated = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(deflated.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, deflated);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(deflated.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + deflated.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function createValidDocxBuffer(title, paragraphs) {
  const bodyParagraphs = [title, ...paragraphs]
    .map(
      (text, idx) =>
        `<w:p><w:r>${idx === 0 ? "<w:rPr><w:b/><w:sz w:val=\"28\"/></w:rPr>" : ""}<w:t>${escapeXml(text)}</w:t></w:r></w:p>`
    )
    .join("");

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyParagraphs}<w:sectPr/></w:body>
</w:document>`;

  return buildZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rels },
    { name: "word/document.xml", data: documentXml },
  ]);
}

function colIndexToLetter(index) {
  let letter = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

export function createValidXlsxBuffer(sheetName, rows) {
  const safeSheet = escapeXml(sheetName.slice(0, 31));
  const rowXml = rows
    .map((cells, rowIdx) => {
      const cellXml = cells
        .map((cell, colIdx) => {
          const ref = `${colIndexToLetter(colIdx)}${rowIdx + 1}`;
          if (typeof cell === "number") {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIdx + 1}">${cellXml}</row>`;
    })
    .join("");

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;

  return buildZip([
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rootRels },
    { name: "xl/workbook.xml", data: workbook },
    { name: "xl/_rels/workbook.xml.rels", data: wbRels },
    { name: "xl/worksheets/sheet1.xml", data: sheetXml },
  ]);
}

// Baseline JPEG encoder (DC-only 8x8 blocks) producing valid color graphics readable by all browsers.
export function createValidJpgBuffer(width = 480, height = 272) {
  const w = Math.ceil(width / 8) * 8;
  const h = Math.ceil(height / 8) * 8;

  const quantTableY = new Array(64).fill(16);
  const quantTableC = new Array(64).fill(16);

  const bitsDcY = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
  const valDcY = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const bitsAcY = [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const valAcY = [0x00];

  function buildHuffCodes(bits, vals) {
    const map = new Map();
    let code = 0;
    let idx = 0;
    for (let len = 1; len <= 16; len += 1) {
      for (let i = 0; i < bits[len - 1]; i += 1) {
        map.set(vals[idx], { code, length: len });
        code += 1;
        idx += 1;
      }
      code <<= 1;
    }
    return map;
  }

  const dcCodes = buildHuffCodes(bitsDcY, valDcY);
  const acCodes = buildHuffCodes(bitsAcY, valAcY);

  const scanBytes = [];
  let bitBuf = 0;
  let bitCount = 0;

  function writeBits(val, len) {
    bitBuf = (bitBuf << len) | (val & ((1 << len) - 1));
    bitCount += len;
    while (bitCount >= 8) {
      const byte = (bitBuf >>> (bitCount - 8)) & 0xff;
      scanBytes.push(byte);
      if (byte === 0xff) scanBytes.push(0x00);
      bitCount -= 8;
    }
  }

  function encodeDc(diff) {
    const abs = Math.abs(diff);
    let cat = 0;
    let t = abs;
    while (t > 0) {
      cat += 1;
      t >>= 1;
    }
    const sym = dcCodes.get(cat);
    writeBits(sym.code, sym.length);
    if (cat > 0) {
      const encoded = diff > 0 ? diff : diff + ((1 << cat) - 1);
      writeBits(encoded, cat);
    }
    const eob = acCodes.get(0x00);
    writeBits(eob.code, eob.length);
  }

  let prevY = 0;
  let prevCb = 0;
  let prevCr = 0;

  for (let by = 0; by < h; by += 8) {
    for (let bx = 0; bx < w; bx += 8) {
      let r = 248;
      let g = 249;
      let b = 252;

      const inHeader = by < 72;
      const inCardLeft = by >= 96 && by < 232 && bx >= 32 && bx < 224;
      const inCardRight = by >= 96 && by < 232 && bx >= 248 && bx < 448;
      const inAccentBar = by >= 120 && by < 136 && bx >= 56 && bx < 184;
      const inGreenBar = by >= 152 && by < 168 && bx >= 272 && bx < 408;

      if (inHeader) {
        r = 15;
        g = 118;
        b = 110;
      } else if (inAccentBar) {
        r = 45;
        g = 212;
        b = 191;
      } else if (inGreenBar) {
        r = 180;
        g = 83;
        b = 9;
      } else if (inCardLeft || inCardRight) {
        r = 255;
        g = 255;
        b = 255;
      }

      const yVal = 0.299 * r + 0.587 * g + 0.114 * b - 128;
      const cbVal = -0.168736 * r - 0.331264 * g + 0.5 * b;
      const crVal = 0.5 * r - 0.418688 * g - 0.081312 * b;

      const qY = Math.round((yVal * 8) / quantTableY[0]);
      const qCb = Math.round((cbVal * 8) / quantTableC[0]);
      const qCr = Math.round((crVal * 8) / quantTableC[0]);

      encodeDc(qY - prevY);
      prevY = qY;
      encodeDc(qCb - prevCb);
      prevCb = qCb;
      encodeDc(qCr - prevCr);
      prevCr = qCr;
    }
  }

  if (bitCount > 0) {
    writeBits((1 << (8 - bitCount)) - 1, 8 - bitCount);
  }

  function segment(marker, payload) {
    const len = payload.length + 2;
    return Buffer.concat([
      Buffer.from([0xff, marker, (len >> 8) & 0xff, len & 0xff]),
      Buffer.from(payload),
    ]);
  }

  const app0 = segment(0xe0, [
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);
  const dqt0 = segment(0xdb, [0x00, ...quantTableY]);
  const dqt1 = segment(0xdb, [0x01, ...quantTableC]);
  const sof0 = segment(0xc0, [
    0x08,
    (h >> 8) & 0xff,
    h & 0xff,
    (w >> 8) & 0xff,
    w & 0xff,
    0x03,
    0x01, 0x11, 0x00,
    0x02, 0x11, 0x01,
    0x03, 0x11, 0x01,
  ]);
  const dhtDc0 = segment(0xc4, [0x00, ...bitsDcY, ...valDcY]);
  const dhtAc0 = segment(0xc4, [0x10, ...bitsAcY, ...valAcY]);
  const sos = segment(0xda, [0x03, 0x01, 0x00, 0x02, 0x00, 0x03, 0x00, 0x00, 0x3f, 0x00]);

  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    app0,
    dqt0,
    dqt1,
    sof0,
    dhtDc0,
    dhtAc0,
    sos,
    Buffer.from(scanBytes),
    Buffer.from([0xff, 0xd9]),
  ]);
}

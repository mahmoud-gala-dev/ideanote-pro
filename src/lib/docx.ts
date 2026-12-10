/**
 * A tiny, dependency-free DOCX writer.
 *
 * Word documents are ZIP archives of XML parts. The archive here uses stored (uncompressed)
 * entries, which is valid ZIP and opens fine in Word, Pages, LibreOffice and Google Docs, so the
 * whole thing stays a few hundred lines with no extra package in the bundle.
 */

export interface DocxRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  /** Font size in points. */
  size?: number;
  /** Six digit hex colour, with or without a leading #. */
  color?: string;
}

export interface DocxParagraph {
  runs?: DocxRun[];
  text?: string;
  align?: 'right' | 'center' | 'left' | 'both';
  bold?: boolean;
  size?: number;
  color?: string;
  /** Space after the paragraph in twentieths of a point (dxa). Defaults to 160. */
  spaceAfter?: number;
  /** Indent the whole paragraph (dxa), used for notes under a sentence. */
  indent?: number;
}

export interface DocxDocumentOptions {
  title?: string;
  subtitle?: string;
  paragraphs: DocxParagraph[];
  footer?: string;
  /** Arabic-first layout: right aligned, RTL runs and an RTL section. */
  rtl?: boolean;
  createdAt?: Date;
}

/* ------------------------------------------------------------------ ZIP ---- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

class ByteWriter {
  private bytes: number[] = [];

  push(...values: number[]): void {
    for (const value of values) this.bytes.push(value & 0xff);
  }

  pushU16(value: number): void {
    this.push(value, value >>> 8);
  }

  pushU32(value: number): void {
    this.push(value, value >>> 8, value >>> 16, value >>> 24);
  }

  pushBytes(data: Uint8Array): void {
    for (let i = 0; i < data.length; i += 1) this.bytes.push(data[i]);
  }

  get length(): number {
    return this.bytes.length;
  }

  toUint8Array(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

const utf8 = (value: string): Uint8Array => new TextEncoder().encode(value);

/** Builds a ZIP archive from entries using the store method (no compression). */
export function zipStore(entries: ZipEntry[], date = new Date()): Uint8Array {
  const { time, date: dosDate } = dosDateTime(date);
  const out = new ByteWriter();
  const central = new ByteWriter();

  for (const entry of entries) {
    const nameBytes = utf8(entry.name);
    const crc = crc32(entry.data);
    const offset = out.length;

    out.pushU32(0x04034b50);
    out.pushU16(20); // version needed
    out.pushU16(0x0800); // UTF-8 names
    out.pushU16(0); // store
    out.pushU16(time);
    out.pushU16(dosDate);
    out.pushU32(crc);
    out.pushU32(entry.data.length);
    out.pushU32(entry.data.length);
    out.pushU16(nameBytes.length);
    out.pushU16(0); // extra length
    out.pushBytes(nameBytes);
    out.pushBytes(entry.data);

    central.pushU32(0x02014b50);
    central.pushU16(20); // version made by
    central.pushU16(20); // version needed
    central.pushU16(0x0800);
    central.pushU16(0);
    central.pushU16(time);
    central.pushU16(dosDate);
    central.pushU32(crc);
    central.pushU32(entry.data.length);
    central.pushU32(entry.data.length);
    central.pushU16(nameBytes.length);
    central.pushU16(0); // extra
    central.pushU16(0); // comment
    central.pushU16(0); // disk
    central.pushU16(0); // internal attrs
    central.pushU32(0); // external attrs
    central.pushU32(offset);
    central.pushBytes(nameBytes);
  }

  const centralOffset = out.length;
  const centralBytes = central.toUint8Array();
  out.pushBytes(centralBytes);

  out.pushU32(0x06054b50);
  out.pushU16(0); // disk
  out.pushU16(0); // disk with central dir
  out.pushU16(entries.length);
  out.pushU16(entries.length);
  out.pushU32(centralBytes.length);
  out.pushU32(centralOffset);
  out.pushU16(0); // comment length

  return out.toUint8Array();
}

/* ------------------------------------------------------------------ XML ---- */

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const cleanColor = (value: string | undefined): string | null => {
  if (!value) return null;
  const hex = value.replace(/^#/, '').trim();
  return /^[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : null;
};

function runProperties(run: DocxRun, rtl: boolean): string {
  const parts: string[] = [];
  if (run.bold) parts.push('<w:b/><w:bCs/>');
  if (run.italic) parts.push('<w:i/><w:iCs/>');
  if (run.strike) parts.push('<w:strike/>');
  const color = cleanColor(run.color);
  if (color) parts.push(`<w:color w:val="${color}"/>`);
  if (run.size) {
    const half = Math.round(run.size * 2);
    parts.push(`<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`);
  }
  if (run.underline) parts.push('<w:u w:val="single"/>');
  if (rtl) parts.push('<w:rtl/>');
  return parts.length > 0 ? `<w:rPr>${parts.join('')}</w:rPr>` : '';
}

function paragraphXml(paragraph: DocxParagraph, rtl: boolean): string {
  const align = paragraph.align ?? (rtl ? 'right' : 'left');
  const spacing = paragraph.spaceAfter ?? 160;
  const pPr: string[] = [];
  if (rtl) pPr.push('<w:bidi/>');
  pPr.push(`<w:spacing w:before="0" w:after="${spacing}" w:line="360" w:lineRule="auto"/>`);
  if (paragraph.indent) pPr.push(`<w:ind w:start="${paragraph.indent}"/>`);
  pPr.push(`<w:jc w:val="${align === 'both' ? 'both' : align}"/>`);

  const runs: DocxRun[] =
    paragraph.runs && paragraph.runs.length > 0
      ? paragraph.runs
      : [{ text: paragraph.text ?? '', bold: paragraph.bold, size: paragraph.size, color: paragraph.color }];

  const body = runs
    .filter((run) => run.text.length > 0)
    .map((run) => `<w:r>${runProperties(run, rtl)}<w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`)
    .join('');

  return `<w:p><w:pPr>${pPr.join('')}</w:pPr>${body}</w:p>`;
}

function documentXml(options: DocxDocumentOptions): string {
  const rtl = options.rtl !== false;
  const paragraphs: DocxParagraph[] = [];

  if (options.title?.trim()) {
    paragraphs.push({
      text: options.title.trim(),
      bold: true,
      size: 22,
      spaceAfter: 80,
    });
  }
  if (options.subtitle?.trim()) {
    paragraphs.push({
      text: options.subtitle.trim(),
      size: 10.5,
      color: '6B7280',
      spaceAfter: 280,
    });
  }
  paragraphs.push(...options.paragraphs);
  if (paragraphs.length === 0) paragraphs.push({ text: '' });
  if (options.footer?.trim()) {
    paragraphs.push({ text: options.footer.trim(), size: 9, color: '9CA3AF', spaceAfter: 0 });
  }

  const body = paragraphs.map((paragraph) => paragraphXml(paragraph, rtl)).join('');
  const section = [
    '<w:sectPr>',
    '<w:pgSz w:w="11906" w:h="16838"/>',
    '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>',
    rtl ? '<w:bidi/>' : '',
    '</w:sectPr>',
  ].join('');

  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<w:body>${body}${section}</w:body></w:document>`
  );
}

function stylesXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults>' +
    '<w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/>' +
    '<w:sz w:val="24"/><w:szCs w:val="24"/>' +
    '<w:lang w:val="en-US" w:bidi="ar-EG"/>' +
    '</w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr></w:pPrDefault>' +
    '</w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '</w:styles>'
  );
}

function contentTypesXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/word/document.xml" ' +
    'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ' +
    'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/docProps/core.xml" ' +
    'ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '<Override PartName="/docProps/app.xml" ' +
    'ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
    '</Types>'
  );
}

function rootRelsXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
    'Target="word/document.xml"/>' +
    '<Relationship Id="rId2" ' +
    'Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" ' +
    'Target="docProps/core.xml"/>' +
    '<Relationship Id="rId3" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" ' +
    'Target="docProps/app.xml"/>' +
    '</Relationships>'
  );
}

function documentRelsXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" ' +
    'Target="styles.xml"/>' +
    '</Relationships>'
  );
}

function coreXml(title: string, createdAt: Date): string {
  const stamp = `${createdAt.toISOString().slice(0, 19)}Z`;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties ' +
    'xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${escapeXml(title)}</dc:title>` +
    '<dc:creator>IdeaNote Pro</dc:creator>' +
    '<cp:lastModifiedBy>IdeaNote Pro</cp:lastModifiedBy>' +
    `<dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified>` +
    '</cp:coreProperties>'
  );
}

function appXml(): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">' +
    '<Application>IdeaNote Pro</Application>' +
    '</Properties>'
  );
}

/** Builds a complete .docx file as bytes. */
export function buildDocx(options: DocxDocumentOptions): Uint8Array {
  const createdAt = options.createdAt ?? new Date();
  const entries: ZipEntry[] = [
    { name: '[Content_Types].xml', data: utf8(contentTypesXml()) },
    { name: '_rels/.rels', data: utf8(rootRelsXml()) },
    { name: 'docProps/core.xml', data: utf8(coreXml(options.title ?? '', createdAt)) },
    { name: 'docProps/app.xml', data: utf8(appXml()) },
    { name: 'word/document.xml', data: utf8(documentXml(options)) },
    { name: 'word/styles.xml', data: utf8(stylesXml()) },
    { name: 'word/_rels/document.xml.rels', data: utf8(documentRelsXml()) },
  ];
  return zipStore(entries, createdAt);
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

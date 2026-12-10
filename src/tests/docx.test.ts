import { describe, expect, it } from 'vitest';
import { buildDocx, crc32, DOCX_MIME } from '../lib/docx';

function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('no end of central directory');
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  for (let i = 0; i < count; i += 1) {
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLen + localExtraLen;
    files.set(name, bytes.subarray(start, start + compressedSize));
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const text = (files: Map<string, Uint8Array>, name: string) =>
  new TextDecoder().decode(files.get(name) ?? new Uint8Array());

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});

describe('buildDocx', () => {
  const bytes = buildDocx({
    title: 'فكرة & مقال',
    subtitle: 'وصف <المشروع>',
    paragraphs: [
      { text: 'الجملة الأولى في المقال.' },
      { runs: [{ text: 'جملة غامقة', bold: true, size: 14, color: '#FF8800' }] },
    ],
    footer: 'IdeaNote Pro',
    createdAt: new Date('2026-12-10T09:00:00Z'),
  });

  it('is a zip archive with the parts Word needs', () => {
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const files = readZip(bytes);
    for (const part of [
      '[Content_Types].xml',
      '_rels/.rels',
      'docProps/core.xml',
      'docProps/app.xml',
      'word/document.xml',
      'word/styles.xml',
      'word/_rels/document.xml.rels',
    ]) {
      expect(files.has(part)).toBe(true);
    }
  });

  it('writes right-to-left paragraphs with the text escaped', () => {
    const document = text(readZip(bytes), 'word/document.xml');
    expect(document).toContain('<w:bidi/>');
    expect(document).toContain('<w:rtl/>');
    expect(document).toContain('فكرة &amp; مقال');
    expect(document).toContain('وصف &lt;المشروع&gt;');
    expect(document).toContain('الجملة الأولى في المقال.');
    expect(document).toContain('<w:pgSz w:w="11906" w:h="16838"/>');
  });

  it('keeps run formatting', () => {
    const document = text(readZip(bytes), 'word/document.xml');
    expect(document).toContain('<w:b/><w:bCs/>');
    expect(document).toContain('<w:sz w:val="28"/>');
    expect(document).toContain('<w:color w:val="FF8800"/>');
  });

  it('uses the docx mime type', () => {
    expect(DOCX_MIME).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  });
});

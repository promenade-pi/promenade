import test from 'node:test';
import assert from 'node:assert/strict';
import { XmlScanner } from '../../src/ingest/lib/xml-scan.ts';
import { JsonRootStreamer } from '../../src/ingest/lib/json-stream.ts';

/** Every way the input can be cut in two, plus one character at a time. */
function* splits(text: string) {
  for (let i = 0; i <= text.length; i++) yield [text.slice(0, i), text.slice(i)];
  yield [...text];
}

function scanXml(chunks: string[]) {
  const events: unknown[] = [];
  const s = new XmlScanner({
    onOpen: (name: string, attrs: object, selfClosing: boolean) => events.push([name, attrs, selfClosing]),
    onClose: (name: string) => events.push(`/${name}`),
  });
  for (const c of chunks) s.write(c);
  s.end();
  return events;
}

test('XML attributes: quoting, entities, whitespace and bare values, across any chunk boundary', () => {
  const xml = `<?xml version="1.0"?><!-- a > b --><log a = "1 > 0"\n\tb='say "hi"' c="x &amp; &#233;" d="">`
    + `<string key="k/1" value="é😀"/><e flag x=1 /><e/></log>`;
  const expected = [
    ['log', { a: '1 > 0', b: 'say "hi"', c: 'x & é', d: '' }, false],
    ['string', { key: 'k/1', value: 'é😀' }, true], '/string',
    ['e', { flag: '', x: '1' }, true], '/e',
    ['e', {}, true], '/e',
    '/log',
  ];
  for (const chunks of splits(xml)) assert.deepEqual(scanXml(chunks), expected);
});

test('JSON elements: escapes, brackets inside strings and nesting, across any chunk boundary', () => {
  const doc = {
    version: 'events',
    events: [
      { id: 'e"1', type: 'a\\', note: '}]{[ "x" \\" é😀\n', attributes: [{ name: 'n', value: [1, { z: '' }] }] },
      { id: 'e2' },
    ],
    skipped: [{ id: 'no' }],
    objects: [{ id: 'o1', relationships: [] }],
  };
  const expected = [['events', doc.events[0]], ['events', doc.events[1]], ['objects', doc.objects[0]]];
  for (const text of [JSON.stringify(doc), JSON.stringify(doc, null, 2)]) {
    for (const chunks of splits(text)) {
      const seen: unknown[] = [];
      const s = new JsonRootStreamer({
        arrays: ['events', 'objects'], onElement: (k: string, el: unknown) => { seen.push([k, el]); },
      } as any);
      for (const c of chunks) s.write(c);
      s.end();
      assert.deepEqual(seen, expected);
    }
  }
});

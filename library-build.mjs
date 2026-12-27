// Kutubxona manbalari bitta gzip arxivining ketma-ket qismlarida saqlanadi.
// [katalog, {hujjatId: bo‘limlar[]}]. Matnlar har bir hujjat uchun alohida yuklanadi.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import assert from 'node:assert/strict';

// O‘RQ-410 manbasining 8–10-moddalari bitta ro‘yxatga birlashgan.
function splitSafetyArticles(doc, rows) {
  if (rows.some(s => s.id === 'a9')) return;
  const i = rows.findIndex(s => s.id === 'a8');
  const parts = rows[i].text.replace(/^- /gm,'').split(/\n(?=(?:9|10)-modda\.)/);
  assert.equal(parts.length, 3);
  const restored = parts.map((part, n) => {
    const lines = part.split('\n');
    const title = (n ? lines.shift() : rows[i].title) + ' ' + lines.shift();
    const number = String(8+n);
    return {id:'a'+number, number, title, text:lines.join('\n'), anchor:''};
  });
  rows.splice(i, 1, ...restored);
  const a25 = rows.find(s => s.id === 'a25');
  const [last, ...body] = a25.text.split('\n');
  a25.title += ' ' + last;
  a25.text = body.join('\n');
  const a22 = rows.find(s => s.id === 'a22');
  const at = a22.title.indexOf(' Xodim quyidagi');
  if (at > 0) {
    a22.text = a22.title.slice(at+1) + '\n' + a22.text;
    a22.title = a22.title.slice(0, at);
  }
  doc.count += 2;
  doc.articles += 2;
}

export function buildLibrary(dist = 'dist') {
  const dir = join(dist, 'library');
  mkdirSync(dir, { recursive: true });
  const parts = Array.from({ length: 7 }, (_, i) =>
    readFileSync(new URL('./library-data/part' + (i+1) + '.bin', import.meta.url)));
  const [catalog, docs] = JSON.parse(gunzipSync(Buffer.concat(parts)).toString('utf8'));
  const index = [];
  const emit = (id, data) => writeFileSync(join(dir, id+'.json'), JSON.stringify(data));
  assert.equal(catalog.length, 56);
  assert.equal(new Set(catalog.map(d => d.id)).size, catalog.length);
  for (const doc of catalog) {
    assert.match(doc.id, /^[a-z0-9-]+$/);
    assert.ok(doc.title && doc.topic && doc.kind);
    assert.match(doc.url, /^(?:https:\/\/lex\.uz\/uz\/docs\/-\d+)?$/);
    const sections = docs[doc.id];
    if (doc.id === 'orq410') splitSafetyArticles(doc, sections);
    if (['vm424','vm758'].includes(doc.id)) doc.title = doc.title
      .replace('respublikasi', 'Respublikasi').replace('mehnat kodeksi', 'Mehnat kodeksi');
    assert.equal(sections.length, doc.count);
    assert.equal(new Set(sections.map(s => s.id)).size, sections.length);
    assert.equal(sections.filter(s => s.number).length, doc.articles);
    for (const s of sections) {
      assert.match(s.id, /^[a-z0-9-]+$/);
      assert.ok(s.title && typeof s.text === 'string');
      assert.ok(!s.text.includes('Hujjatga taklif yuborish'));
      index.push([doc.id, s.id, s.title]);
    }
    emit(doc.id, sections);
  }
  for (const [doc, id] of [['mehnat','a257'],['notariat','a2-1'],['fk2','a599'],['111460','a31-1']]) {
    assert.ok(docs[doc].find(s => s.id === id)?.text, doc+' '+id);
  }
  assert.ok(docs['4386848'].some(s => s.text.includes('✓')));
  emit('catalog', catalog);
  emit('index', index);
}


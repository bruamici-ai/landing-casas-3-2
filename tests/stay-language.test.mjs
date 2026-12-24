import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageOf, translations, translate } from '../src/data/stay-copy.js';
import { collectionStatus, phaseCopy } from '../src/client/stay-language.js';
import { stayManifestResponse } from '../src/server/stay-manifest.mjs';

test('unknown preferences default to Spanish and every translation keeps its placeholders', () => {
  for (const value of [undefined, null, 'invalid', 'constructor', ['pt']]) assert.equal(languageOf(value), 'es');
  const slots = value => (value.match(/\{\w+\}/g) || []).sort();
  for (const [source, pair] of Object.entries(translations)) {
    assert.equal(pair.length, 2);
    assert.equal(translate(source,'es'), source);
    for (const value of pair) {
      assert.ok(value.trim());
      assert.deepEqual(slots(value), slots(source));
    }
  }
  assert.equal(translate('Hola, {name}', 'pt', { name:'{days} $&' }), 'Olá, {days} $&');
});

test('all stay phases use the selected language across New Year', () => {
  for (const [date, pt, en] of [
    ['2026-12-22', 'Faltam 2 dias', 'in 2 days'],
    ['2026-12-23', 'Falta 1 dia', 'tomorrow'],
    ['2026-12-24', 'Esperamos você', 'expecting you'],
    ['2026-12-31', 'você encontra', 'Find Wi-Fi'],
    ['2027-01-01', 'amanhã', 'tomorrow'],
    ['2027-01-02', 'até as 10h', '10 AM'],
    ['2027-01-03', 'Agradecemos', 'Thank you'],
  ]) {
    const phase = lang => phaseCopy(date, '2026-12-24', '2027-01-02', lang);
    assert.ok(phase('pt')[1].includes(pt));
    assert.ok(phase('en')[1].includes(en));
    assert.notEqual(phase('pt')[0], phase('es')[0]);
  }
});

test('trash collection uses Mendoza dates regardless of the visitor’s locale', () => {
  const friday = new Date('2026-12-26T02:59:00Z');
  const saturday = new Date('2026-12-26T03:00:00Z');
  assert.match(collectionStatus(friday,'pt').today, /sexta-feira/);
  assert.match(collectionStatus(friday,'pt').message, /há coleta/);
  assert.equal(collectionStatus(friday,'en').pickup, true);
  assert.equal(collectionStatus(saturday,'pt').pickup, false);
  assert.match(collectionStatus(saturday,'en').message, /no collection/);
  assert.match(collectionStatus(saturday,'es').today, /sábado/);
});

test('localized shortcuts keep the same identity and private launch URL', async () => {
  const manifest = lang => stayManifestResponse(new URL('https://example.invalid/?token=' + 'a'.repeat(43) + '&lang=' + lang)).json();
  const es = await manifest('unknown');
  assert.equal(es.short_name, 'Mi estadía');
  for (const [lang, title] of [['pt','Minha estadia'], ['en','My stay']]) {
    const other = await manifest(lang);
    assert.equal(other.short_name, title);
    assert.equal(other.id, es.id);
    assert.equal(other.start_url, es.start_url);
  }
});

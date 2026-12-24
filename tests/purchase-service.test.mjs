// Run after the Astro build, like the stay social preview test.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const page = path => readFileSync(new URL('../dist/' + path + '/index.html', import.meta.url), 'utf8');
const text = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('service listing and order page distinguish seven days from Express requests', () => {
  for (const path of ['servicios', 'servicios/compras-previas']) {
    const content = text(page(path));
    assert.match(content, /Compra programada .?10%.{0,25}7 días o más de anticipación al check-in/);
    assert.match(content, /Compra Express .?25%.{0,25}menos de 7 días para el check-in, está sujeta a disponibilidad/);
    assert.match(content, /ticket de Carrefour/i);
    assert.doesNotMatch(content, /ticket (mas|más|\+) 10%/i);
  }
});

test('stock, possible price differences and omitted items are in a closed disclosure before ordering', () => {
  for (const path of ['servicios/compras-previas', 'la-casa-frente-al-parque', 'casa-avellaneda', 'estadia']) {
    const html = page(path);
    const match = html.match(/<details class="purchase-info"([^>]*)>([\s\S]*?)<\/details>/);
    assert.ok(match, path);
    assert.doesNotMatch(match[1], /\bopen\b/);
    const details = text(match[2]);
    assert.match(details, /^\+ Información/);
    assert.match(details, /cada comercio maneja su stock.*ni hacernos cargo de los faltantes/);
    assert.match(details, /características similares.*puede costar más/);
    assert.match(details, /no compramos ese producto ni te lo cobramos/);
    const action = path === 'servicios/compras-previas' ? 'data-purchase-whatsapp' : 'data-service-link="compras-previas"';
    assert.ok(html.indexOf(action) > match.index);
  }
});

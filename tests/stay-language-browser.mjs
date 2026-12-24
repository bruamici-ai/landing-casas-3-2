// Build first, then run against a local headless Chromium via CHROME_CDP_URL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { browserPage } from './stay-browser-helper.mjs';
import { stayManifestResponse } from '../src/server/stay-manifest.mjs';
import { translations } from '../src/data/stay-copy.js';

const origin = 'https://stay.invalid';
const html = await readFile(new URL('../dist/estadia/index.html', import.meta.url), 'utf8');
for (const [casa, idioma] of [['parque', 'pt'], ['avellaneda', 'en'], ['parque', undefined]]) {
  const stay = { casa, idioma, nombre:'Demo <b>&', check_in:'2026-12-24', check_out:'2027-01-03', timezone:'America/Argentina/Mendoza' };
  let openings = 0;
  const intercept = async request => {
    const url = new URL(request.url);
    if (url.origin !== origin) return { body:'' };
    if (url.pathname.startsWith('/estadia/')) return { type:'text/html', body:html };
    if (url.pathname === '/api/estadia-manifest') return { type:'application/manifest+json', body:await stayManifestResponse(url).text() };
    if (url.pathname.endsWith('/apertura')) { openings++; return { status:204 }; }
    if (url.pathname.startsWith('/estadia-api/')) return { body:JSON.stringify(stay) };
    if (/^\/_astro\/[\w.-]+\.(js|css)$/.test(url.pathname)) {
      return { type:url.pathname.endsWith('.js') ? 'text/javascript' : 'text/css',
        body:await readFile(new URL('../dist' + url.pathname, import.meta.url)) };
    }
    return { body:'' };
  };
  const url = origin + '/estadia/' + 'a'.repeat(43) + '?casa=' + casa;
  const page = await browserPage(url, intercept);
  const { evaluate, command, wait } = page;
  const ready = "document.querySelector('[data-portal]')?.hidden === false";
  const language = "document.querySelector('[data-stay-language]').value";
  const change = lang => evaluate("(()=>{const picker=document.querySelector('[data-stay-language]');picker.value='" + lang + "';picker.dispatchEvent(new Event('change'))})()");
  try {
    await wait(ready + " || document.querySelector('[data-error]')?.hidden === false");
    assert.equal(await evaluate(ready), true);
    assert.equal(await evaluate(language), idioma || 'es');
    assert.equal(await evaluate("document.querySelectorAll('.guest-guide').length"), 1);
    assert.equal(await evaluate("document.querySelector('.guest-guide').dataset.guide"), casa);
    assert.equal(await evaluate("document.querySelector('[data-greeting]').childElementCount"), 0);
    await evaluate("document.querySelector('.check-item input').click();document.querySelector('[data-reveal$=wifi]').click()");
    assert.equal(await evaluate("document.querySelector('.purchase-info').open"), false);
    await evaluate("document.querySelector('.purchase-info summary').click()");
    for (const [lang, title, hello, wifi, month, today] of [
      ['pt','Boas-vindas','Olá','Ocultar Wi-Fi','dezembro','Hoje'],
      ['es','Bienvenidos','Hola','Ocultar Wi-Fi','diciembre','Hoy'],
      ['en','Welcome','Hello','Hide Wi-Fi','December','Today'],
    ]) {
      await change(lang);
      const info = await evaluate("document.querySelector('.purchase-info[open]').innerText");
      assert.ok(info.includes('10%') && info.includes('25%'));
      assert.ok(info.includes({ es:'puede costar más', pt:'pode custar mais', en:'may cost more' }[lang]));
      assert.ok(info.includes({ es:'ni te lo cobramos', pt:'você não paga', en:'won’t be charged' }[lang]));
      assert.equal(await evaluate("document.querySelector('[data-portal] h1').textContent"), title);
      assert.equal(await evaluate("document.querySelector('[data-greeting]').textContent"), hello + ', ' + stay.nombre);
      assert.equal(await evaluate("document.querySelector('[data-reveal$=wifi]').textContent"), wifi);
      assert.ok(await evaluate("document.querySelector('.check-item input').checked && !document.querySelector('.wifi-value').hidden"));
      assert.ok((await evaluate("document.querySelector('[data-check-in]').textContent")).includes(month));
      assert.ok((await evaluate("document.querySelector('[data-collection-status]').textContent")).startsWith(today));
      assert.ok(await evaluate("new URL(document.querySelector('[data-service-link]').href).searchParams.get('text').includes('" + month + "')"));
      assert.ok(await evaluate("document.querySelector('link[rel=manifest]').href.includes('lang=" + lang + "')"));
      assert.ok(await evaluate(`Array.from(document.querySelectorAll('[data-service-link]')).every(link =>
        new URL(link.href).searchParams.get('text').includes(link.dataset.serviceContact))`));
      // Flag new untranslated copy as well as missing DOM bindings, without logging guest data.
      const allowed = [
        'Wi-Fi', 'Check-in', 'Check-out', 'Jacuzzi', 'La Casa Frente al Parque', 'Casa Avellaneda',
        'Almacén de Sabores', 'La Vene', 'Al Fuego', 'Experiencias Mendoza',
        ...Object.entries(translations).map(([es, [pt, en]]) => ({ es, pt, en })[lang]),
      ];
      const missing = await evaluate(`(()=>{
        const words = new Set(${JSON.stringify(allowed)});
        const root = document.querySelector('[data-portal] .guest-guide');
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const missed = new Set();
        while (walker.nextNode()) {
          const parent = walker.currentNode.parentElement;
          if (parent.closest('script,style,svg,.private-value strong,p.private-value,.help-card h3,[data-collection-status],figcaption,.partner-cover-credit')) continue;
          const text = walker.currentNode.data.trim();
          if (/[a-zA-Z]/.test(text) && !words.has(text)) missed.add(parent.closest('section')?.id || 'footer');
        }
        return Array.from(missed);
      })()`);
      assert.deepEqual(missing, [], 'Incomplete translation in ' + lang + ' sections: ' + missing.join(', '));
      for (const width of [320,390,1366]) {
        await command('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<500});
        await evaluate('new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
        assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth+1"), lang + ' overflow ' + width);
        assert.ok(await evaluate(`(()=>{
          const button=document.querySelector('[data-stay-save]').getBoundingClientRect();
          return ['[data-stay-language]', '[data-portal] .em-brand__art'].every(selector=>{
            const box=document.querySelector(selector).getBoundingClientRect();
            return box.right<=button.left || box.top>=button.bottom;
          })
        })()`), lang + ' overlap ' + width);
      }
    }
    assert.equal(openings, 1);
    await command('Page.reload');
    await wait(ready);
    assert.equal(await evaluate(language), 'en');
    await command('Page.navigate', {url:url.replace('a'.repeat(43),'b'.repeat(43))});
    await wait(ready);
    assert.equal(await evaluate(language), idioma || 'es');
    await change('en');
    await command('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})"});
    await command('Page.reload');
    await wait(ready);
    assert.equal(await evaluate(language), idioma || 'es');
    await change('pt');
    assert.equal(await evaluate(language), 'pt');
    console.log(casa, idioma || 'legacy', 'OK');
  } finally { await page.close(); }
}

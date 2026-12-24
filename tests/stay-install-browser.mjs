// Browser helper reused from landing/tests/central-house-browser.mjs.
// Optional real Chrome checks. Synthetic network responses, no database writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { browserPage } from './stay-browser-helper.mjs';
async function capture(page,name){const {data}=await page.command('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(os.tmpdir(),name),Buffer.from(data,'base64'))}






const base=process.env.STAY_INSTALL_URL||'http://127.0.0.1:5248', token='s'.repeat(43);
const intercept = request => request.url.includes('/estadia-api/estadia/') ? {body:JSON.stringify({casa:'parque',nombre:'Huésped de prueba',check_in:'2026-11-20',check_out:'2026-11-25',timezone:'America/Argentina/Mendoza'})} : null;
let page=await browserPage(base+'/estadia?token='+token,intercept);
try {
  await page.wait("document.querySelector('[data-stay-install]')?.open");
  const manifest=await page.command('Page.getAppManifest');
  assert.equal(manifest.errors.length,0);
  const parsed=JSON.parse(manifest.data);
  assert.equal(parsed.start_url,'/estadia?token='+token);
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install] img').getAttribute('src')"),'/brand/horizontal-dark.svg');
  for (const width of [1366,390]) {
    await page.command('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<500});
    assert.equal(await page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),true);
    assert.equal(await page.evaluate("(()=>{const r=document.querySelector('[data-stay-install]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"),true);
    await capture(page,'stay-install-'+width+'.png');
  }
  await page.command('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});
  await page.command('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27});
  await page.wait("document.querySelector('[data-stay-install]')?.open === false");
  await page.command('Page.reload');
  await page.wait("document.querySelector('[data-portal]')?.hidden === false");
  await new Promise(resolve=>setTimeout(resolve,1800));
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install]').open"),false);
  // Simulate the browser event: native install consumes it exactly once.
  await page.evaluate("(()=>{window.installCalls=0;const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.installCalls++};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e);document.querySelector('[data-stay-save]').click();document.querySelector('[data-stay-install-native]').click()})()");
  await page.wait("document.querySelector('[data-stay-install]')?.open === false");
  assert.equal(await page.evaluate('window.installCalls'),1);
  await page.evaluate("document.querySelector('[data-stay-save]').click()");
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install-native]').hidden"),true);
  await page.evaluate("window.dispatchEvent(new Event('appinstalled'))");
  assert.equal(await page.evaluate("document.querySelector('[data-stay-save]').hidden"),true);
} finally {await page.close()}
page=await browserPage(base+'/estadia?token=invalid',intercept);
try {
  await page.wait("document.querySelector('[data-error]')?.hidden === false");
  assert.equal(await page.evaluate("document.querySelector('[data-stay-save]').hidden"),true);
  assert.equal(await page.evaluate("!!document.querySelector('link[rel=manifest]')"),false);
} finally {await page.close()}
page=await browserPage(base+'/estadia?token='+token,request=>request.url.includes('/estadia-api/estadia/')?{status:404,body:'{}'}:null);
try {
  await page.wait("document.querySelector('[data-error]')?.hidden === false");
  assert.equal(await page.evaluate("document.querySelector('[data-stay-save]').hidden"),true);
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install]').open"),false);
} finally {await page.close()}
page=await browserPage(base+'/estadia?token='+token,intercept);
try {
  await page.command('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'});
  await page.command('Page.reload');
  await page.wait("document.querySelector('[data-stay-install]')?.open");
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install-help]').textContent.includes('Compartir')"),true);
  await page.command('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(navigator,'standalone',{value:true})"});
  await page.command('Page.reload');
  await page.wait("document.querySelector('[data-portal]')?.hidden === false");
  await new Promise(resolve=>setTimeout(resolve,1800));
  assert.equal(await page.evaluate("document.querySelector('[data-stay-save]').hidden"),true);
  assert.equal(await page.evaluate("document.querySelector('[data-stay-install]').open"),false);
} finally {await page.close()}
console.log('Stay install: manifest parsed by Chrome, mobile/desktop layout, Escape, session dismissal, one-use native prompt, appinstalled, iOS, standalone, malformed and revoked links passed. Synthetic responses only.');

import { languageOf, locales, translate, translations } from '../data/stay-copy.js';

export function currentLanguage() {
  return languageOf(document.documentElement.lang.split('-')[0]);
}

// Bind only known copy, once, before any guest-specific values are rendered.
// Updating individual text nodes keeps the checklist, disclosures and focus intact.
function bindCopy(root) {
  const updates = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.data;
    const key = source.trim();
    if (!Object.hasOwn(translations, key) ||
        node.parentElement.closest('script, style, [data-reveal], .private-value strong, p.private-value, .help-card h3')) continue;
    updates.push(lang => { node.data = source.replace(key, () => translate(key, lang)); });
  }
  const attributes = ['aria-label', 'alt', 'title', 'data-show-label', 'data-hide-label'];
  for (const element of root.querySelectorAll(attributes.map(attr => '[' + attr + ']').join(','))) {
    for (const attr of attributes) {
      const key = element.getAttribute(attr);
      if (key && Object.hasOwn(translations, key)) {
        updates.push(lang => element.setAttribute(attr, translate(key, lang)));
      }
    }
  }
  return lang => {
    for (const update of updates) update(lang);
    for (const button of root.querySelectorAll('[data-reveal]')) {
      button.textContent = button.getAttribute('aria-expanded') === 'true'
        ? button.dataset.hideLabel : button.dataset.showLabel;
    }
  };
}

export function collectionStatus(now, lang) {
  const timeZone = 'America/Argentina/Mendoza';
  const weekday = now.toLocaleDateString('en-US', { timeZone, weekday:'short' });
  const pickup = !['Tue', 'Sat'].includes(weekday);
  const date = now.toLocaleDateString(locales[lang], { timeZone, weekday:'long', month:'long', day:'numeric' });
  const message = pickup
    ? ': hay recolección. Sacá las bolsas entre las 21:00 y las 00:00.'
    : ': no hay recolección. No saques bolsas a la calle. Planificá el retiro de los residuos antes del check-out: no debe quedar basura en la propiedad.';
  return { pickup, today: translate('Hoy', lang) + ' ' + date, message: translate(message, lang) };
}

export function renderCollectionStatus() {
  const { pickup, today, message } = collectionStatus(new Date(), currentLanguage());
  for (const status of document.querySelectorAll('[data-collection-status]')) {
    const heading = document.createElement('strong');
    heading.textContent = today;
    status.replaceChildren(heading, document.createTextNode(message));
    status.classList.toggle('is-collection', pickup);
    status.classList.toggle('no-collection', !pickup);
  }
}

export const dayNumber = iso => Date.parse(iso + 'T00:00:00Z') / 86400000;

export function phaseCopy(today, checkIn, checkOut, lang) {
  const current = dayNumber(today), arrival = dayNumber(checkIn), departure = dayNumber(checkOut);
  const days = arrival - current;
  const copy = (label, message) => [translate(label, lang), translate(message, lang, { days })];
  if (days > 0) return copy('Antes de tu llegada', days === 1 ? 'Falta 1 día para recibirte.' : 'Faltan {days} días para recibirte.');
  if (current === arrival) return copy('Día de llegada', 'Hoy te esperamos. Tené a mano la dirección y las indicaciones de acceso.');
  if (current === departure - 1) return copy('Antes de la salida', 'Mañana es tu check-out. Revisá el checklist y las indicaciones de llaves y residuos.');
  if (current === departure) return copy('Día de salida', 'Hoy es tu check-out. La salida es hasta las 10:00.');
  if (current > departure) return copy('Estadía finalizada', 'Gracias por habernos elegido. Esperamos que hayas disfrutado Mendoza.');
  return copy('Durante tu estadía', 'Encontrá aquí el Wi-Fi y toda la información para disfrutar la casa.');
}

function setMessage(link, message) {
  const url = new URL(link.href);
  url.searchParams.set('text', message);
  link.href = url.href;
}

function localizeLinks(guide, lang, stay, arrival, departure) {
  const t = (key, values) => translate(key, lang, values);
  const house = guide.querySelector('.hero-house-name').textContent;
  const [primary, backup] = guide.querySelectorAll('.help-card a[href*="wa.me"]');
  const host = primary?.closest('article')?.querySelector('h3')?.textContent || '';
  if (primary) setMessage(primary, t('Hola {host}, te escribo desde la guía de {house}.', { host, house }));
  if (backup) setMessage(backup, t('Hola {host}, soy huésped de {house} y necesito ayuda.', {
    host: backup.closest('article').querySelector('h3').textContent, house,
  }));
  for (const link of guide.querySelectorAll('[data-offer-message]')) {
    const partner = link.closest('[data-recommendation]').querySelector('h3').textContent;
    setMessage(link, t('Hola {host}, te consulto por {partner} para mi estadía en {house}.', { host, partner, house }) + ' ' + t(link.dataset.offerMessage));
  }
  for (const link of guide.querySelectorAll('[data-service-link]')) {
    const service = link.closest('.service-offer').querySelector('h3').textContent.trim();
    const contact = link.dataset.serviceContact;
    const intro = stay
      ? t('Hola {host}, soy {name}. Quiero consultar por el servicio de {service}.', { host:contact, name:stay.nombre, service })
      : t('Hola {host}, quiero consultar por el servicio de {service} para {house}.', { host:contact, service, house });
    setMessage(link, stay ? [intro, '', t('Casa') + ': ' + house, 'Check-in: ' + arrival,
      'Check-out: ' + departure, '', t('Detalle') + ':', '-'].join('\n') : intro);
  }
}

async function preferenceKey(token) {
  try {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    return 'stay-language:' + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  } catch { return null; }
}

export async function prepareLanguage(token, preview) {
  const key = preview ? null : await preferenceKey(token);
  let preference;
  try { if (key) preference = localStorage.getItem(key); } catch {}
  if (!Object.hasOwn(locales, preference)) preference = null;
  const initial = preference || languageOf(navigator.language.split('-')[0]);
  const setLanguage = lang => {
    document.documentElement.lang = locales[lang];
    document.title = translate('Mi estadía', lang) + ' | Experiencias Mendoza';
    document.dispatchEvent(new Event('stay-language'));
  };
  const loading = document.querySelector('[data-loading]');
  const hint = loading.querySelector('[data-loading-guide-wrapper]:not([hidden])');
  bindCopy(loading.querySelector('.loading-brand'))(initial);
  bindCopy(document.querySelector('[data-error]'))(initial);
  if (hint) {
    bindCopy(hint)(initial);
    localizeLinks(hint, initial);
  }
  setLanguage(initial);

  return (stay, today) => {
    const portal = document.querySelector('[data-portal]');
    const picker = portal.querySelector('[data-stay-language]');
    const updatePortal = bindCopy(portal);
    const updateDialog = bindCopy(document.querySelector('[data-stay-install]'));
    const updateSave = bindCopy(document.querySelector('[data-stay-save]'));
    const render = lang => {
      picker.value = lang;
      updatePortal(lang);
      updateDialog(lang);
      updateSave(lang);
      const format = new Intl.DateTimeFormat(locales[lang], { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' });
      const arrival = format.format(new Date(stay.check_in + 'T12:00:00Z'));
      const departure = format.format(new Date(stay.check_out + 'T12:00:00Z'));
      const [label, message] = phaseCopy(today(), stay.check_in, stay.check_out, lang);
      portal.querySelector('[data-phase-label]').textContent = label;
      portal.querySelector('[data-phase-message]').textContent = message;
      portal.querySelector('[data-greeting]').textContent = translate('Hola, {name}', lang, { name:stay.nombre });
      portal.querySelector('[data-check-in]').textContent = arrival;
      portal.querySelector('[data-check-out]').textContent = departure;
      localizeLinks(portal, lang, stay, arrival, departure);
      setLanguage(lang);
    };
    picker.addEventListener('change', () => {
      const lang = languageOf(picker.value);
      try { if (key) localStorage.setItem(key, lang); } catch {}
      render(lang);
    });
    render(preference || languageOf(stay.idioma));
  };
}

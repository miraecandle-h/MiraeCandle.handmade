/* ---------- Toujours ouvrir le site en haut de page ---------- */

// Le navigateur ne restaure pas l'ancienne position de défilement au rechargement.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// Un lien partagé avec une ancre (#catalogue, #contact…) ouvre quand même le haut du site.
// On garde l'ancre seulement si on arrive depuis une autre page du site (ex. pages légales).
const fromOwnSite = document.referrer && new URL(document.referrer).origin === location.origin;
if (location.hash && !fromOwnSite) history.replaceState(null, '', location.pathname + location.search);
if (!location.hash) {
  const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  toTop();
  window.addEventListener('load', toTop, { once: true });
}

// Les liens du menu font défiler la page sans ajouter #… à l'adresse,
// pour que l'adresse copiée ou partagée reste celle de l'accueil.
document.querySelectorAll('a[href^="#"]').forEach(link => {
  const id = link.getAttribute('href').slice(1);
  if (!id) return;
  link.addEventListener('click', event => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    if (id === 'accueil') window.scrollTo({ top: 0, behavior: 'smooth' });
    else target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

const collectionsGrid = document.getElementById('collections-grid');
['catalogue-plateau','catalogue-elegant','catalogue-signature','catalogue-coffret-deco'].forEach(id =>
  collectionsGrid.appendChild(document.getElementById(id).closest('.catalogue-card'))
);

/* ---------- Produits (lus depuis les cartes du catalogue) ---------- */

const PHONE = '2250778354795';
const EMAIL = 'miraecandle.h@gmail.com';
const STORAGE_KEY = 'mirae-cart-v1';

const formatPrice = n => n.toLocaleString('fr-FR').replace(/\s/g, '\u202f') + ' FCFA';

// "15 000 FCFA en boîte cadeau · 12 000 FCFA en paquet vitrine" -> 2 variantes
function parseVariants(text) {
  return text.split('·').map(part => {
    const match = part.match(/([\d\s\u00a0\u202f]+)\s*FCFA\s*(.*)/i);
    if (!match) return null;
    return { price: parseInt(match[1].replace(/\D/g, ''), 10), label: match[2].trim() };
  }).filter(Boolean);
}

const cards = [...document.querySelectorAll('.catalogue-card')];
const products = cards.map((card, id) => {
  const priceText = card.querySelector('.price').textContent.trim();
  return {
    id,
    name: card.querySelector('h3').textContent.trim(),
    image: card.querySelector('img').getAttribute('src'),
    variants: parseVariants(priceText)
  };
});

/* ---------- État du panier (conservé dans le navigateur) ---------- */

// cart = [{ id, variant, qty }]
let cart = [];
try {
  cart = (JSON.parse(localStorage.getItem(STORAGE_KEY)) || [])
    .filter(l => products[l.id] && products[l.id].variants[l.variant] && l.qty > 0);
} catch { cart = []; }

const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch {} };
const findLine = (id, variant) => cart.find(l => l.id === id && l.variant === variant);
const unitPrice = l => products[l.id].variants[l.variant]?.price || 0;
const totalQty = () => cart.reduce((s, l) => s + l.qty, 0);
const totalPrice = () => cart.reduce((s, l) => s + unitPrice(l) * l.qty, 0);

function variantText(product, variant) {
  const v = product.variants[variant];
  return product.variants.length > 1 ? v.label.replace(/^en\s+/i, '') : '';
}

/* ---------- Éléments ---------- */

const panel = document.getElementById('cart-panel');
const backdrop = document.getElementById('cart-backdrop');
const opener = document.getElementById('cart-open');
const itemsBox = document.getElementById('cart-items');
const countEl = document.getElementById('cart-count');
const totalEl = document.getElementById('cart-total');
const summaryEl = document.getElementById('cart-summary');
const toast = document.getElementById('cart-toast');
const fab = document.getElementById('cart-fab');
let lastOpener = opener;
const fields = {
  name: document.getElementById('order-name'),
  phone: document.getElementById('order-phone'),
  city: document.getElementById('order-city'),
  message: document.getElementById('order-message')
};
const errorEl = document.getElementById('order-error');
const waLink = document.getElementById('order-whatsapp');
const mailLink = document.getElementById('order-link');

/* ---------- Ouverture / fermeture ---------- */

function openCart(event) {
  if (event && event.currentTarget instanceof HTMLElement) lastOpener = event.currentTarget;
  panel.classList.add('open');
  backdrop.classList.add('open');
  panel.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  hideToast();
  document.getElementById('cart-close').focus();
}

function closeCart() {
  panel.classList.remove('open');
  backdrop.classList.remove('open');
  panel.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  (lastOpener && !lastOpener.hidden && lastOpener.isConnected ? lastOpener : opener).focus();
}

/* ---------- Message de commande ---------- */

function orderText() {
  const lines = cart.map(l => {
    const p = products[l.id];
    const v = variantText(p, l.variant);
    return `• ${p.name}${v ? ' (' + v + ')' : ''} × ${l.qty} = ${formatPrice(unitPrice(l) * l.qty)}`;
  });
  const f = key => fields[key].value.trim();
  return [
    'Bonjour Mirae Candle Handmade, je souhaite commander :',
    '',
    ...lines,
    '',
    `Total estimé : ${formatPrice(totalPrice())} (hors livraison)`,
    'Délai de préparation : 4 à 7 jours',
    '',
    `Nom : ${f('name') || '—'}`,
    `Téléphone : ${f('phone') || '—'}`,
    `Livraison : ${f('city') || '—'}`,
    `Précisions : ${f('message') || 'Aucune'}`,
    '',
    'Merci de me confirmer la disponibilité et les modalités.'
  ].join('\n');
}

// Certaines applis mail (Yahoo Mail, anciens Outlook…) décodent mal les caractères
// accentués dans un lien mailto : on envoie donc un texte 100 % ASCII par e-mail.
function toAscii(text) {
  return text
    .replace(/•/g, '-')
    .replace(/×/g, 'x')
    .replace(/[’‘]/g, "'")
    .replace(/[«»“”]/g, '"')
    .replace(/[—–]/g, '-')
    .replace(/[\u00a0\u202f]/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x00-\x7F]/g, '');
}

function updateOrderLinks() {
  const text = orderText();
  waLink.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`;
  const mailBody = toAscii(text).replace(/\n/g, '\r\n');
  mailLink.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Commande Mirae Candle Handmade')}&body=${encodeURIComponent(mailBody)}`;
}

function validate() {
  let ok = true;
  ['name', 'phone'].forEach(key => {
    const empty = !fields[key].value.trim();
    fields[key].setAttribute('aria-invalid', String(empty));
    if (empty) ok = false;
  });
  errorEl.textContent = ok ? '' : 'Merci d’indiquer votre nom et votre numéro pour que nous puissions vous recontacter.';
  if (!ok) (fields.name.value.trim() ? fields.phone : fields.name).focus();
  return ok;
}

[waLink, mailLink].forEach(link =>
  link.addEventListener('click', event => {
    if (!cart.length || !validate()) { event.preventDefault(); return; }
    updateOrderLinks();
  })
);

Object.values(fields).forEach(input =>
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    if (errorEl.textContent && fields.name.value.trim() && fields.phone.value.trim()) errorEl.textContent = '';
    updateOrderLinks();
  })
);
document.getElementById('order-form').addEventListener('submit', e => e.preventDefault());

/* ---------- Affichage ---------- */

function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function render(newKey) {
  const qty = totalQty();
  countEl.textContent = qty;
  totalEl.textContent = formatPrice(totalPrice());
  summaryEl.textContent = qty ? `${qty} article${qty > 1 ? 's' : ''}` : 'Aucun article';
  panel.classList.toggle('is-empty', !cart.length);

  const wasHidden = fab.hidden;
  fab.hidden = qty === 0;
  document.body.classList.toggle('has-fab', qty > 0);
  document.getElementById('cart-fab-count').textContent = qty;
  document.getElementById('cart-fab-total').textContent = formatPrice(totalPrice());
  fab.setAttribute('aria-label', `Ouvrir le panier : ${qty} article${qty > 1 ? 's' : ''}, ${formatPrice(totalPrice())}`);
  if (wasHidden && !fab.hidden) { fab.classList.remove('appear'); void fab.offsetWidth; fab.classList.add('appear'); }

  itemsBox.replaceChildren();
  if (!cart.length) {
    itemsBox.innerHTML = `
      <div class="empty-cart">
        <i data-lucide="shopping-bag"></i>
        Votre panier attend ses premières bougies.<br>
        <a href="#catalogue" class="primary-button" data-close-cart>Découvrir la collection</a>
      </div>`;
  }

  cart.forEach((line, index) => {
    const p = products[line.id];
    const row = document.createElement('div');
    row.className = 'cart-row' + (newKey === `${line.id}:${line.variant}` ? ' is-new' : '');

    const img = document.createElement('img');
    img.src = p.image;
    img.alt = '';
    img.loading = 'lazy';

    const info = document.createElement('div');

    const top = document.createElement('div');
    top.className = 'cart-row-top';
    const title = document.createElement('h3');
    title.textContent = p.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'cart-remove';
    remove.dataset.action = 'remove';
    remove.dataset.index = index;
    remove.setAttribute('aria-label', 'Retirer ' + p.name);
    remove.innerHTML = '<i data-lucide="trash-2"></i>';
    top.append(title, remove);

    const unit = document.createElement('p');
    unit.className = 'cart-unit';
    unit.textContent = formatPrice(unitPrice(line)) + (p.variants.length === 1 && p.variants[0].label ? ' ' + p.variants[0].label : ' l’unité');

    info.append(top, unit);

    if (p.variants.length > 1) {
      const select = document.createElement('select');
      select.className = 'cart-variant';
      select.dataset.index = index;
      select.setAttribute('aria-label', 'Format de ' + p.name);
      p.variants.forEach((v, i) => {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = `${variantText(p, i)} — ${formatPrice(v.price)}`;
        opt.selected = i === line.variant;
        select.append(opt);
      });
      info.append(select);
    }

    const bottom = document.createElement('div');
    bottom.className = 'cart-row-bottom';
    const qtyBox = document.createElement('div');
    qtyBox.className = 'qty';
    qtyBox.innerHTML = `
      <button type="button" data-action="decrease" data-index="${index}" aria-label="Diminuer la quantité" ${line.qty <= 1 ? 'disabled' : ''}>−</button>
      <span aria-live="polite">${line.qty}</span>
      <button type="button" data-action="increase" data-index="${index}" aria-label="Augmenter la quantité">+</button>`;
    const lineTotal = document.createElement('span');
    lineTotal.className = 'line-total';
    lineTotal.textContent = formatPrice(unitPrice(line) * line.qty);
    bottom.append(qtyBox, lineTotal);

    info.append(bottom);
    row.append(img, info);
    itemsBox.append(row);
  });

  updateOrderLinks();
  lucide.createIcons();
}

function update(newKey) {
  save();
  render(newKey);
  bump(totalEl);
}

/* ---------- Toast "Ajouté au panier" ---------- */

let toastTimer;
function showToast(name) {
  toast.innerHTML = '';
  const text = document.createElement('span');
  text.textContent = `« ${name} » ajouté au panier`;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Voir le panier';
  btn.addEventListener('click', () => openCart());
  toast.append(text, btn);
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 3500);
}
function hideToast() { toast.classList.remove('show'); }

/* ---------- Événements ---------- */

cards.forEach((card, id) => {
  const button = card.querySelector('.add-button');
  const original = button.innerHTML;
  button.addEventListener('click', event => {
    event.preventDefault();
    const line = findLine(id, 0);
    if (line) line.qty++;
    else cart.push({ id, variant: 0, qty: 1 });
    update(`${id}:0`);
    bump(countEl);
    bump(fab);
    showToast(products[id].name);
    button.classList.add('added');
    button.innerHTML = 'Ajouté ✓';
    setTimeout(() => { button.classList.remove('added'); button.innerHTML = original; lucide.createIcons(); }, 1400);
  });
});

itemsBox.addEventListener('click', event => {
  if (event.target.closest('[data-close-cart]')) {
    event.preventDefault();
    closeCart();
    document.getElementById('catalogue').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const index = Number(button.dataset.index);
  const line = cart[index];
  if (!line) return;
  if (button.dataset.action === 'increase') line.qty++;
  else if (button.dataset.action === 'decrease') line.qty = Math.max(1, line.qty - 1);
  else cart.splice(index, 1);
  update();
  bump(countEl);
});

itemsBox.addEventListener('change', event => {
  const select = event.target.closest('.cart-variant');
  if (!select) return;
  const index = Number(select.dataset.index);
  const line = cart[index];
  const variant = Number(select.value);
  const existing = findLine(line.id, variant);
  if (existing && existing !== line) {
    existing.qty += line.qty;
    cart.splice(index, 1);
  } else {
    line.variant = variant;
  }
  update();
});

opener.addEventListener('click', openCart);
fab.addEventListener('click', openCart);
document.getElementById('cart-close').addEventListener('click', closeCart);
backdrop.addEventListener('click', closeCart);

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && panel.classList.contains('open')) closeCart();
  if (event.key === 'Tab' && panel.classList.contains('open')) {
    const focusables = [...panel.querySelectorAll('button,a[href],input,textarea,select')]
      .filter(el => !el.disabled && el.offsetParent !== null);
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

/* ---------- Menu mobile ---------- */

const menuButton = document.getElementById('menu-toggle');
const menu = document.getElementById('main-nav');
menuButton.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
});
menu.querySelectorAll('a').forEach(link =>
  link.addEventListener('click', () => {
    menu.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Ouvrir le menu');
  })
);

render();

/* Page Contact — Mirae Candle Handmade */

const PHONE = '2250778354795';
const EMAIL = 'miraecandle.h@gmail.com';

// Certaines applis mail (Yahoo Mail…) décodent mal les accents dans un lien mailto.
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

const contactForm = document.getElementById('contact-form');
const contactError = document.getElementById('contact-error');
const contactField = id => document.getElementById('contact-' + id);
const v2 = id => contactField(id).value.trim();

contactForm.addEventListener('submit', event => {
  event.preventDefault();
  const channel = event.submitter?.dataset.channel || 'whatsapp';
  const v = id => contactField(id).value.trim();

  const missing = [];
  ['name', 'message'].forEach(id => {
    const empty = !v(id);
    contactField(id).setAttribute('aria-invalid', String(empty));
    if (empty) missing.push(contactField(id));
  });
  const email = contactField('email');
  const badEmail = v('email') && !email.checkValidity();
  email.setAttribute('aria-invalid', String(badEmail));
  if (badEmail) missing.push(email);

  if (missing.length) {
    contactError.textContent = badEmail && missing.length === 1
      ? 'L’adresse e-mail ne semble pas valide.'
      : 'Merci d’indiquer votre nom et votre message.';
    missing[0].focus();
    return;
  }
  contactError.textContent = '';

  const text = [
    `Bonjour Mirae Candle Handmade,`,
    '',
    v('message'),
    '',
    `Sujet : ${v('subject')}`,
    `Nom : ${v('name')}`,
    v('phone') ? `Téléphone : ${v('phone')}` : null,
    v('email') ? `E-mail : ${v('email')}` : null
  ].filter(line => line !== null).join('\n');

  if (channel === 'email') {
    const subject = toAscii(`${v('subject')} - ${v('name')}`);
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(toAscii(text).replace(/\n/g, '\r\n'))}`;
  } else {
    window.open(`https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }
});

contactForm.addEventListener('input', event => {
  event.target.removeAttribute('aria-invalid');
  if (contactError.textContent && v2('name') && v2('message')) contactError.textContent = '';
});


lucide.createIcons();

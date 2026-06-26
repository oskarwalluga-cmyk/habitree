// Upgrade-to-Pro modal + license activation UI.
import { el, openModal, toast } from './dom';
import { activateLicense, deactivateLicense, isPro } from './pro';

const PRO_FEATURES = [
  ['♾️', 'Unlimited habits', 'Track as many habits as you like — no 5-habit cap.'],
  ['🎨', 'Extra themes', 'Unlock Midnight, Sakura and Ocean color palettes.'],
  ['📊', 'Advanced stats', 'Deeper breakdowns: best day, monthly trends, per-habit rates.'],
  ['🏅', 'Badge showcase', 'Show off every badge you’ve earned in a dedicated gallery.'],
  ['☁️', 'Cloud sync (roadmap)', 'Optional encrypted sync across devices — coming later.']
];

export function showUpgrade(reason?: string) {
  const wrap = el('div', { class: 'upgrade' });

  if (reason) {
    wrap.appendChild(el('p', { class: 'upgrade-reason' }, [reason]));
  }

  if (isPro()) {
    wrap.appendChild(el('div', { class: 'pro-active' }, [
      el('div', { class: 'pro-active-badge' }, ['🌳 Pro active']),
      el('p', { class: 'muted' }, ['Thank you for supporting Habitree. All Pro features are unlocked.'])
    ]));
    const deactivate = el('button', {
      class: 'btn btn-ghost',
      onclick: () => {
        deactivateLicense();
        toast('Pro deactivated on this device', 'info');
        modal.close();
      }
    }, ['Deactivate license']);
    wrap.appendChild(deactivate);
    const modal = openModal('Habitree Pro', wrap, { wide: true });
    return;
  }

  wrap.appendChild(el('p', { class: 'upgrade-lead' }, [
    'Habitree is local-first and yours forever. Unlock everything with a one-time purchase — no subscription required.'
  ]));

  const price = el('div', { class: 'price-card' }, [
    el('div', { class: 'price-amount' }, ['€29']),
    el('div', { class: 'price-sub' }, ['one-time · lifetime']),
    el('div', { class: 'price-or' }, ['or €3.99 / month'])
  ]);
  wrap.appendChild(price);

  const list = el('ul', { class: 'feature-list' });
  PRO_FEATURES.forEach(([emoji, title, desc]) => {
    list.appendChild(el('li', { class: 'feature-item' }, [
      el('span', { class: 'feature-emoji' }, [emoji]),
      el('div', {}, [
        el('strong', {}, [title]),
        el('div', { class: 'muted small' }, [desc])
      ])
    ]));
  });
  wrap.appendChild(list);

  const buy = el('a', {
    class: 'btn btn-primary btn-block',
    href: 'https://oskarwalluga.gumroad.com/l/habitree',
    target: '_blank',
    rel: 'noopener'
  }, ['Get Habitree Pro']);
  wrap.appendChild(buy);

  // Activation
  wrap.appendChild(el('div', { class: 'divider' }, [el('span', {}, ['Already have a key?'])]));
  const keyInput = el('input', {
    type: 'text',
    class: 'input',
    placeholder: 'HABITREE-XXXX-XXXX-XXXX',
    'aria-label': 'License key',
    autocomplete: 'off',
    spellcheck: 'false'
  }) as HTMLInputElement;
  const activateBtn = el('button', {
    class: 'btn btn-secondary btn-block',
    onclick: async () => {
      activateBtn.setAttribute('disabled', '');
      const res = await activateLicense(keyInput.value);
      activateBtn.removeAttribute('disabled');
      toast(res.message, res.ok ? 'success' : 'error');
      if (res.ok) modal.close();
    }
  }, ['Activate license']);
  wrap.appendChild(keyInput);
  wrap.appendChild(activateBtn);
  wrap.appendChild(el('p', { class: 'muted small center' }, ['Demo key: HABITREE-TEST-1234-DEMO']));

  const modal = openModal('Upgrade to Pro', wrap, { wide: true });
}

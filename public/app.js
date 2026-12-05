import { World } from '/world.js';
import { Billing, PRESETS, detectRecommendedPreset, settingsFor } from '/upgrade.js';
import { zoneAt } from '/zones.js';

const $ = (s) => (s.startsWith('#') || s.startsWith('.') ? document.querySelector(s) : document.getElementById(s) || document.querySelector(s));

let currentPanel = 'mall';
const CLIENT_VERSION = '6.0.0';

const I18N = {
  en: {
    floor1: 'Floor 1 • Hypermarket',
    floor2: 'Floor 2 • Fashion & Lifestyle',
    floor3: 'Floor 3 • Tech, Food Court & CinePlex',
    takeTrolley: 'Take Trolley [T]',
    returnTrolley: 'Return Trolley [T]',
    checkout: 'Checkout [E]',
    directory: 'Directory',
    cart: 'Cart',
  },
  ta: {
    floor1: 'தளம் 1 • ஹைப்பர் மார்க்கெட்',
    floor2: 'தளம் 2 • ஆடை & ஃபேஷன்',
    floor3: 'தளம் 3 • டெக், உணவு & சினிமா',
    takeTrolley: 'டிராலி எடு [T]',
    returnTrolley: 'டிராலி திருப்பு [T]',
    checkout: 'பில்லிங் [E]',
    directory: 'வழிகாட்டி',
    cart: 'வண்டி',
  },
  hi: {
    floor1: 'मंज़िल 1 • हाइपरमार्केट',
    floor2: 'मंज़िल 2 • फ़ैशन और लाइफ़स्टाइल',
    floor3: 'मंज़िल 3 • टेक, फूड कोर्ट और सिनेमा',
    takeTrolley: 'ट्रॉली लें [T]',
    returnTrolley: 'ट्रॉली लौटाएं [T]',
    checkout: 'बिलिंग [E]',
    directory: 'डायरेक्टरी',
    cart: 'कार्ट',
  },
};

function getTabPresenceId() {
  let pid = sessionStorage.getItem('hm_tab_pid');
  if (!pid || !/^[-0-9a-f]{36}$/.test(pid)) {
    pid = crypto.randomUUID();
    sessionStorage.setItem('hm_tab_pid', pid);
  }
  return pid;
}

const state = {
  catalog: { sections: [], products: [], mallSections: [], mallProducts: [] },
  allItems: [],
  cart: [],
  user: null,
  token: localStorage.getItem('hm_token') || '',
  presenceId: getTabPresenceId(),
  trolleyPermit: sessionStorage.getItem('hm_trolley_permit') || '',
  presenceSeq: 0,
  presenceBusy: false,
  presenceBackoffMs: 0,
  lastConflictMsg: '',
  lang: localStorage.getItem('hm_lang') || 'en',
  quality: localStorage.getItem('hm_quality') || detectRecommendedPreset(),
  autoPerf: localStorage.getItem('hm_autoperf') !== '0',
  mapFloor: 1,
  world: null,
  billing: null,
  assistedBusy: false,
};

const toast = (msg, err = false) => {
  const el = $('#toast');
  el.textContent = msg;
  el.className = err ? 'toast error' : 'toast';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.add('hidden'), 3400);
};

async function api(path, optsOrMethod = {}, bodyData = null) {
  const url = path.startsWith('/') ? path : `/api/${path}`;
  const opts = typeof optsOrMethod === 'string'
    ? { method: optsOrMethod, body: bodyData ? JSON.stringify(bodyData) : undefined }
    : optsOrMethod;
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const res = await fetch(url, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || `HTTP ${res.status}`);
    e.status = res.status;
    e.data = data;
    throw e;
  }
  return data;
}

function floorLabel(f) {
  const dict = I18N[state.lang] || I18N.en;
  return f === 3 ? dict.floor3 : f === 2 ? dict.floor2 : dict.floor1;
}

function applyLangUI() {
  const dict = I18N[state.lang] || I18N.en;
  const f = state.world?.pos?.floor || 1;
  $('#floor-pill').textContent = floorLabel(f);
  $('#directory-btn').textContent = dict.directory;
  $('#take-trolley').textContent = state.world?.hasTrolley ? dict.returnTrolley : dict.takeTrolley;
  $('#checkout-short').textContent = dict.checkout;
}

function itemName(p) {
  if (state.lang === 'ta' && p.nameTa) return p.nameTa;
  if (state.lang === 'hi' && p.nameHi) return p.nameHi;
  return p.name;
}

function syncCartVisuals() {
  const count = state.cart.reduce((s, l) => s + l.quantity, 0);
  $('#cart-count').textContent = String(count);
  state.world?.setCart?.(state.cart);
}

function addCart(product, variant = {}, fromWorld = false) {
  if (!product) return;
  const key = `${product.id}:${variant.size || ''}:${variant.color || ''}`;
  const existing = state.cart.find((c) => c.key === key);
  if (existing) existing.quantity += 1;
  else {
    state.cart.push({
      key,
      id: product.id,
      name: product.name,
      price: product.price,
      floor: product.floor || 1,
      size: variant.size || null,
      color: variant.color || null,
      quantity: 1,
    });
  }
  if (fromWorld) state.world?.triggerPickArc?.(product);
  syncCartVisuals();
  toast(`${product.name} added to trolley`);
}

function openModal(html, type = 'modal') {
  const isBilling = type === true || type === 'billing';
  currentPanel = isBilling ? 'billing' : 'modal';
  if ($('overlay')) $('overlay').hidden=type==='billing';
  document.body.classList.toggle('billing-active', isBilling);
  $('#modal-content').innerHTML = html;
  $('#modal').classList.remove('hidden');
}

function closeModal(completed = false) {
  currentPanel = 'mall';
  if ($('overlay')) $('overlay').hidden = false;
  document.body.classList.remove('billing-active');
  $('#modal').classList.add('hidden');
  $('#drawer').classList.add('hidden');
  state.assistedBusy = false;
  state.world?.endBilling?.(completed);
}

function showProduct(p) {
  if (typeof p === 'string') p = state.allItems.find((x) => x.id === p);
  if (!p) return;
  const sizeHtml = p.sizes?.length
    ? `<label style="display:block;margin:8px 0">Size: <select id="p-size">${p.sizes.map((s) => `<option>${s}</option>`).join('')}</select></label>`
    : '';
  const colorHtml = p.colors?.length
    ? `<label style="display:block;margin:8px 0">Color: <select id="p-color">${p.colors.map((c) => `<option>${c}</option>`).join('')}</select></label>`
    : '';
  const specsHtml = p.specs ? `<p style="color:#9eb0c7;font-size:13px;margin:8px 0">Specs: ${p.specs}</p>` : '';
  const demoNote = p.demoOnly
    ? `<div style="background:#2b1c10;border:1px solid #f59e0b;padding:8px;border-radius:8px;font-size:12px;margin:8px 0;color:#fde68a">Interactive Mall Demonstration: simulated pass/order booking preview.</div>`
    : '';

  openModal(`
    <h2 style="margin-bottom:6px">${itemName(p)}</h2>
    <p style="color:#9eb0c7;font-size:13px">${p.brand} • ${p.department} • Floor ${p.floor || 1}</p>
    <p style="font-size:20px;font-weight:800;color:#f59e0b;margin:10px 0">Rs. ${p.price} <span style="font-size:13px;color:#64748b;text-decoration:line-through">Rs. ${p.mrp || p.price}</span></p>
    ${specsHtml}${demoNote}${sizeHtml}${colorHtml}
    <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
      <button id="m-add" class="btn-primary">Add to Trolley</button>
      <button id="m-guide" class="btn-chip">Guide Me (3D)</button>
      <button id="m-close" class="btn-chip">Close</button>
    </div>
  `);
  $('#m-add').onclick = () => {
    addCart(p, { size: $('#p-size')?.value, color: $('#p-color')?.value }, true);
    closeModal();
  };
  $('#m-guide').onclick = () => {
    closeModal();
    if ((p.floor || 1) !== state.world.pos.floor) state.world.goToFloor(p.floor || 1);
    state.world.guideTo(p);
    toast(`Guided to ${p.name} on Floor ${p.floor || 1}`);
  };
  $('#m-close').onclick = () => closeModal();
}

function showCart() {
  const total = state.cart.reduce((s, c) => s + c.price * c.quantity, 0);
  const rows = state.cart.length
    ? state.cart.map((c, i) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.08)">
        <div>
          <div style="font-weight:700;font-size:13px">${c.name}${c.size ? ` (${c.size})` : ''}</div>
          <div style="font-size:12px;color:#9eb0c7">Rs. ${c.price} × ${c.quantity}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="btn-chip" data-dec="${i}">-</button>
          <button class="btn-chip" data-inc="${i}">+</button>
          <button class="btn-chip" data-rem="${i}">×</button>
        </div>
      </div>`).join('')
    : '<p style="color:#9eb0c7;margin:14px 0">Your trolley basket is empty.</p>';

  $('#drawer-content').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <h3>Trolley Contents</h3>
      <button id="d-close" class="btn-chip">Close</button>
    </div>
    ${rows}
    <div style="margin-top:14px;font-size:16px;font-weight:800">Total: ₹${total.toLocaleString('en-IN')}</div>
    <div style="display:flex;gap:8px;margin-top:12px">
      <button id="d-checkout" class="btn-primary" ${state.cart.length ? '' : 'disabled'}>Checkout →</button>
      <button id="d-clear" class="btn-chip">Clear</button>
    </div>
  `;
  $('#drawer').classList.remove('hidden');
  $('#d-close').onclick = () => $('#drawer').classList.add('hidden');
  $('#d-clear').onclick = () => { state.cart = []; syncCartVisuals(); showCart(); };
  $('#d-checkout').onclick = () => { $('#drawer').classList.add('hidden'); startBilling(); };
  $('#drawer-content').querySelectorAll('[data-inc]').forEach((b) => (b.onclick = () => { state.cart[+b.dataset.inc].quantity++; syncCartVisuals(); showCart(); }));
  $('#drawer-content').querySelectorAll('[data-dec]').forEach((b) => (b.onclick = () => {
    const idx = +b.dataset.dec;
    if (--state.cart[idx].quantity <= 0) state.cart.splice(idx, 1);
    syncCartVisuals();
    showCart();
  }));
  $('#drawer-content').querySelectorAll('[data-rem]').forEach((b) => (b.onclick = () => {
    state.cart.splice(+b.dataset.rem, 1);
    syncCartVisuals();
    showCart();
  }));
}

function scanOne(id) {
  const b = state.billing;
  if (!b || state.world?.scan) return;
  const l = b.next(id);
  if (!l) return;
  const prod = state.allItems.find((x) => x.id === id) || l;
  renderBillingDrawer(`Conveyor moving: ${prod.name}...`);

  const ok = state.world?.startManualScan?.(prod, b, () => {
    state.world?.audio?.playBeep?.();
    b.finish(l);
    renderBillingDrawer(`Barcode read & packed: ${prod.name}`);
  });
  if (!ok) {
    state.world?.audio?.playBeep?.();
    b.finish(l);
    renderBillingDrawer(`Barcode read & packed: ${prod.name}`);
  }
}

function handleWorldItem(id) {
  return currentPanel==='billing'?scanOne(id):showProduct(id);
}

async function startBilling() {
  if (!state.cart.length) {
    toast('Add items to your trolley before checkout.', true);
    return;
  }
  state.billing = new Billing(state.cart);
  state.world?.startBilling?.(window.devicePixelRatio || 1, state.billing);
  const items = state.cart.map((c) => ({ id: c.id, quantity: c.quantity }));
  state.quote = await api('quote','POST',{ items, fulfillment: 'pickup' }).catch(() => null);
  renderBillingDrawer('Ready at Counter 01 • Unload each item onto the conveyor');
}

/**
 * Right-side Manual Billing Drawer keeping the 3D Counter 01, Conveyor, Cashier & Packing Bag 100% visible!
 */
function renderBillingDrawer(statusText = '') {
  currentPanel = 'billing';
  if ($('overlay')) $('overlay').hidden = true;
  document.body.classList.add('billing-active');
  const b = state.billing;
  const pct = b.expected ? Math.round((b.count / b.expected) * 100) : 0;

  const rows = b.lines.map((l) => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid rgba(255,255,255,0.08)">
      <div>
        <div style="font-weight:700;font-size:13.5px">${l.name}</div>
        <small style="color:#9eb0c7">${l.scanned} / ${l.quantity} scanned • ₹${l.price}</small>
      </div>
      <button class="btn-chip" data-unload="${l.id}" ${l.scanned >= l.quantity || b.busy ? 'disabled' : ''}>Unload</button>
    </div>
  `).join('');

  $('#drawer-content').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
      <h2 style="font-size:19px">Counter 01 · Manual billing</h2>
      <button id="b-exit-drawer" class="btn-chip">×</button>
    </div>
    <p style="font-size:12px;color:#9eb0c7;margin-bottom:10px">Unload one product at a time. Watch the item travel across the conveyor, scan under the red laser, and pack into the bag.</p>
    <div style="background:#0c1726;border:1px solid #1e3a2f;border-radius:10px;padding:12px;margin-bottom:10px">
      <div style="font-size:12px;color:#9eb0c7">${b.count} / ${b.expected} items scanned</div>
      <div style="font-size:26px;font-weight:900;color:#fff;margin:4px 0">₹${b.total.toLocaleString('en-IN')}</div>
      <div style="height:6px;background:#1e293b;border-radius:4px;overflow:hidden"><div style="height:100%;width:${pct}%;background:#22c55e;transition:width 0.25s"></div></div>
    </div>
    <div style="font-size:12px;background:#162436;padding:7px 10px;border-radius:7px;margin-bottom:10px;color:#bbf7d0">${statusText || 'Ready to unload'}</div>
    ${rows}
    <div style="display:grid;gap:8px;margin-top:14px">
      <button id="b-assist" class="btn-chip" ${b.done || b.busy ? 'disabled' : ''}>Assisted scan remaining</button>
      <button id="b-review" class="btn-primary" ${b.count === 0 ? 'disabled' : ''}>Review final bill →</button>
    </div>
  `;
  $('#drawer').classList.remove('hidden');

  $('#drawer-content').querySelectorAll('[data-unload]').forEach((btn) => {
    btn.onclick = () => scanOne(btn.dataset.unload);
  });

  $('#b-assist').onclick = () => {
    if (state.assistedBusy) return;
    state.assistedBusy = true;
    const stepNext = () => {
      if (!state.assistedBusy || currentPanel !== 'billing') return;
      const nextLine = b.lines.find((l) => l.scanned < l.quantity);
      if (!nextLine) { state.assistedBusy = false; return; }
      const prod = state.allItems.find((x) => x.id === nextLine.id) || nextLine;
      const l = b.next(nextLine.id);
      if (!l) return;
      renderBillingDrawer(`Conveyor moving: ${prod.name}...`);
      state.world?.startManualScan?.(prod, b, () => {
        state.world?.audio?.playBeep?.();
        b.finish(l);
        renderBillingDrawer(`Scanned & packed: ${prod.name}`);
        setTimeout(stepNext, 140);
      });
    };
    stepNext();
  };

  $('#b-review').onclick = () => showFinalReviewModal();
  $('#b-exit-drawer').onclick = () => closeModal(false);
}

function showFinalReviewModal() {
  const b = state.billing;
  if (!b.done) {
    // Allow completing remaining assisted scans cleanly or reviewing scanned total
    toast('Unload & scan all items before final payment.', true);
    return;
  }
  openModal(`
    <h2 style="color:#4ade80;margin-bottom:6px">Final Bill &amp; Payment</h2>
    <p style="font-size:13px;color:#9eb0c7;margin-bottom:10px">${b.count} items scanned &amp; packed into HyperMart bags</p>
    <div style="font-size:22px;font-weight:800;margin-bottom:14px">Payable Total: ₹${b.total.toLocaleString('en-IN')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button id="b-pay-cod" class="btn-primary">Confirm COD Order</button>
      <button id="b-back-scan" class="btn-chip">Back</button>
    </div>
  `, 'billing');

  $('#b-pay-cod').onclick = async () => {
    try {
      const items = state.cart.map((c) => ({ id: c.id, quantity: c.quantity }));
      const key = 'HM-' + crypto.randomUUID();
      const order = await api('orders','POST',{ items, key, payment: 'cod', fulfillment: 'pickup', slot: '12:00–15:00' });
      state.cart = [];
      syncCartVisuals();
      closeModal(true);
      toast(`Order ${order.id || 'confirmed'} placed! Shopping bags packed.`);
    } catch (err) {
      toast(err.message, true);
      if (err.status === 401) showLogin();
    }
  };
  $('#b-back-scan').onclick = () => {
    $('#modal').classList.add('hidden');
    renderBillingDrawer();
  };
}

function showDirectory() {
  const curF = state.world?.pos?.floor || 1;
  openModal(`
    <h2 style="margin-bottom:8px">HyperMart 3D • Mall Directory</h2>
    <p style="font-size:13px;color:#9eb0c7;margin-bottom:12px">You are currently on <b>Floor ${curF}</b>. Select a floor or call a Passenger Glass Lift:</p>
    <div style="display:grid;gap:10px">
      <div style="padding:12px;border:1px solid var(--border);border-radius:10px;background:#16233a">
        <b>Floor 1 (Ground) — Indian Hypermarket &amp; Groceries</b>
        <p style="font-size:12px;color:#9eb0c7;margin:4px 0">16 Aisles • Fresh Produce, Snacks, Spices, Dairy, Billing Counters &amp; Trolley Bay</p>
        <button class="btn-primary" data-go-floor="1">Go to Floor 1</button>
      </div>
      <div style="padding:12px;border:1px solid var(--border);border-radius:10px;background:#16233a">
        <b>Floor 2 — Fashion, Silks &amp; Lifestyle Showrooms</b>
        <p style="font-size:12px;color:#9eb0c7;margin:4px 0">Vasthra Silks, Metro Menswear, Kaveri Women &amp; Kids, Aura Footwear, Trial Rooms</p>
        <button class="btn-primary" data-go-floor="2">Go to Floor 2</button>
      </div>
      <div style="padding:12px;border:1px solid var(--border);border-radius:10px;background:#16233a">
        <b>Floor 3 — TechZone Electronics, Food Court &amp; CinePlex Multiplex</b>
        <p style="font-size:12px;color:#9eb0c7;margin:4px 0">Laptops, 4K OLED TVs, Home Appliances, Dakshin Food Court &amp; CinePlex Lobby</p>
        <button class="btn-primary" data-go-floor="3">Go to Floor 3</button>
      </div>
    </div>
    <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end">
      <button id="dir-call-lift" class="btn-chip">Call Nearest Lift</button>
      <button id="dir-close" class="btn-chip">Close</button>
    </div>
  `);
  $('#modal-content').querySelectorAll('[data-go-floor]').forEach((btn) => {
    btn.onclick = () => { state.world?.goToFloor?.(+btn.dataset.goFloor); closeModal(); };
  });
  $('#dir-call-lift').onclick = () => { state.world?.callLift?.(null, state.world?.pos?.floor || 1); closeModal(); };
  $('#dir-close').onclick = () => closeModal();
}

function showLiftPanel(liftId, currentFloor) {
  openModal(`
    <h2 style="margin-bottom:6px">${liftId === 'lift-east' ? 'East' : 'West'} Panoramic Glass Lift</h2>
    <p style="font-size:13px;color:#9eb0c7;margin-bottom:12px">Currently at Floor ${currentFloor}. Choose destination floor (Trolleys permitted):</p>
    <div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn-primary btn-lg" data-lift-f="1">F1 • Hypermarket</button>
      <button class="btn-primary btn-lg" data-lift-f="2">F2 • Fashion</button>
      <button class="btn-primary btn-lg" data-lift-f="3">F3 • Tech &amp; CinePlex</button>
    </div>
    <div style="display:flex;gap:8px">
      <button id="lp-exit" class="btn-chip">Step Out onto Floor ${currentFloor}</button>
      <button id="lp-close" class="btn-chip">Close</button>
    </div>
  `);
  $('#modal-content').querySelectorAll('[data-lift-f]').forEach((btn) => {
    btn.onclick = () => { state.world?.callLift?.(liftId, +btn.dataset.liftF); closeModal(); };
  });
  $('#lp-exit').onclick = () => { state.world?.exitLift?.(); closeModal(); };
  $('#lp-close').onclick = () => closeModal();
}

function showSettings() {
  const rec = detectRecommendedPreset();
  const recLabel = PRESETS[rec]?.label || 'Balanced';
  const opts = Object.entries(PRESETS)
    .map(([k, v]) => `<option value="${k}" ${state.quality === k ? 'selected' : ''}>${v.label} (Scale ${v.scale}x • ${v.shadows ? 'Shadows On' : 'Shadows Off'})</option>`)
    .join('');

  openModal(`
    <h2 style="margin-bottom:6px">Graphics &amp; Performance Settings</h2>
    <p style="font-size:12.5px;color:#38bdf8;margin-bottom:12px">Recommended for this device: <b>${recLabel}</b> • Build ${CLIENT_VERSION}</p>
    <label style="display:block;margin-bottom:10px">Quality Preset:
      <select id="s-quality" style="width:100%;margin-top:6px;padding:8px;background:#18263d;color:#fff;border:1px solid var(--border);border-radius:8px">${opts}</select>
    </label>
    <label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;font-size:13px">
      <input id="s-auto" type="checkbox" ${state.autoPerf ? 'checked' : ''}> Auto Performance (step down if FPS &lt; 22 on low-RAM laptops)
    </label>
    <div style="display:flex;gap:8px">
      <button id="s-save" class="btn-primary">Apply</button>
      <button id="s-close" class="btn-chip">Close</button>
    </div>
  `);
  $('#s-save').onclick = () => {
    state.quality = $('#s-quality').value;
    state.autoPerf = $('#s-auto').checked;
    localStorage.setItem('hm_quality', state.quality);
    localStorage.setItem('hm_autoperf', state.autoPerf ? '1' : '0');
    state.world?.setQuality?.(state.quality, state.autoPerf);
    closeModal();
    toast(`Graphics set to ${settingsFor(state.quality).label}`);
  };
  $('#s-close').onclick = () => closeModal();
}

function showLogin() {
  openModal(`
    <h2 style="margin-bottom:10px">${state.user ? 'Account' : 'Sign In to HyperMart'}</h2>
    ${
      state.user
        ? `<p>Signed in as <b>${state.user.name || state.user.email}</b></p><button id="u-out" class="btn-chip" style="margin-top:12px">Sign Out</button>`
        : `<input id="l-email" type="email" placeholder="Email" value="demo@hypermart.in" style="width:100%;padding:8px;margin-bottom:8px;background:#18263d;color:#fff;border:1px solid var(--border);border-radius:8px">
           <input id="l-pass" type="password" placeholder="Password" value="hypermart123" style="width:100%;padding:8px;margin-bottom:10px;background:#18263d;color:#fff;border:1px solid var(--border);border-radius:8px">
           <div style="display:flex;gap:8px"><button id="l-in" class="btn-primary">Sign In</button><button id="l-reg" class="btn-chip">Quick Register</button></div>`
    }
    <button id="l-close" class="btn-chip" style="margin-top:12px">Close</button>
  `);
  if ($('#l-in')) {
    $('#l-in').onclick = async () => {
      try {
        const res = await api('/api/login', { method: 'POST', body: JSON.stringify({ email: $('#l-email').value, password: $('#l-pass').value }) });
        state.token = res.token; state.user = res.user; localStorage.setItem('hm_token', state.token);
        $('#account').textContent = res.user.name || 'Account'; closeModal(); toast(`Welcome ${res.user.name}!`);
      } catch (err) { toast(err.message, true); }
    };
  }
  if ($('#l-reg')) {
    $('#l-reg').onclick = async () => {
      try {
        const res = await api('/api/register', { method: 'POST', body: JSON.stringify({ name: 'Mall Shopper', email: $('#l-email').value, password: $('#l-pass').value }) });
        state.token = res.token; state.user = res.user; localStorage.setItem('hm_token', state.token);
        $('#account').textContent = res.user.name || 'Account'; closeModal(); toast('Account created!');
      } catch (err) { toast(err.message, true); }
    };
  }
  if ($('#u-out')) {
    $('#u-out').onclick = () => { state.token = ''; state.user = null; localStorage.removeItem('hm_token'); $('#account').textContent = 'Sign In'; closeModal(); };
  }
  $('#l-close').onclick = () => closeModal();
}

function renderBrowse() {
  const q = ($('#browse-search').value || '').toLowerCase();
  const cat = $('#category-filter').value;
  const brand = $('#brand-filter').value;
  const items = state.allItems.filter((p) => {
    if (cat && p.department !== cat) return false;
    if (brand && p.brand !== brand) return false;
    if (q && !`${p.name} ${p.brand} ${p.department}`.toLowerCase().includes(q)) return false;
    return true;
  });
  $('#product-grid').innerHTML = items.map((p) => `
    <article class="p-card">
      <div class="p-floor">Floor ${p.floor || 1} • ${p.department}</div>
      <div class="p-title">${itemName(p)}</div>
      <div class="p-sub">${p.brand} • ${p.unit || ''}</div>
      <div class="p-price">Rs. ${p.price}</div>
      <div class="p-btns">
        <button class="btn-primary" data-b-add="${p.id}">Add</button>
        <button class="btn-chip" data-b-view="${p.id}">View</button>
      </div>
    </article>`).join('');
  $('#product-grid').querySelectorAll('[data-b-add]').forEach((b) => (b.onclick = () => addCart(state.allItems.find((x) => x.id === b.dataset.bAdd), {}, true)));
  $('#product-grid').querySelectorAll('[data-b-view]').forEach((b) => (b.onclick = () => showProduct(b.dataset.bView)));
}

function drawMinimap() {
  const c = $('#map');
  if (!c) return;
  const g = c.getContext('2d');
  const f = state.mapFloor || state.world?.pos?.floor || 1;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#0d1626';
  g.fillRect(0, 0, c.width, c.height);
  const mapX = (wx) => 110 + wx * 3.8, mapZ = (wz) => 110 + wz * 3.6;

  g.strokeStyle = '#334155';
  g.lineWidth = 2;
  g.strokeRect(mapX(-21), mapZ(-25), 42 * 3.8, 46 * 3.6);
  if (f === 1) {
    g.fillStyle = '#1e3a5f';
    for (const s of state.catalog.sections || []) g.fillRect(mapX(s.x) - 10, mapZ(s.z) - 3, 20, 6);
    g.fillStyle = '#22c55e';
    g.fillRect(mapX(6) - 8, mapZ(17.5) - 4, 34, 8);
  } else {
    g.strokeStyle = '#f59e0b';
    g.strokeRect(mapX(-8.5), mapZ(-13.5), 17 * 3.8, 23 * 3.6);
  }
  g.fillStyle = '#38bdf8';
  g.fillRect(mapX(-10.5) - 4, mapZ(-15.2) - 4, 8, 8);
  g.fillRect(mapX(10.5) - 4, mapZ(-15.2) - 4, 8, 8);

  const p = state.world?.pos;
  if (p) {
    g.fillStyle = f === p.floor ? '#f59e0b' : '#94a3b8';
    g.beginPath();
    g.arc(mapX(p.x), mapZ(p.z), 5, 0, Math.PI * 2);
    g.fill();
  }
}

/**
 * Authoritative, serialized Presence heartbeat with HMAC permit recovery & conflict reconciliation.
 */
let presenceInFlight = null;
async function pushPresence(priority = false) {
  if (!state.world) return;
  if (state.presenceBusy) {
    if (!priority) return;
    await presenceInFlight?.catch?.(() => {});
  }
  state.presenceBusy = true;
  presenceInFlight = (async () => {
    try {
      state.presenceSeq += 1;
      const res = await api('/api/presence', {
        method: 'POST',
        body: JSON.stringify({
          id: state.presenceId,
          seq: state.presenceSeq,
          x: Number(state.world.pos.x.toFixed(2)),
          z: Number(state.world.pos.z.toFixed(2)),
          floor: state.world.pos.floor,
          yaw: Number(state.world.pos.yaw.toFixed(2)),
          trolley: state.world.hasTrolley,
          trolleyPermit: state.trolleyPermit || undefined,
        }),
      });
      state.presenceBackoffMs = 0;
      if (res.trolleyPermit) {
        state.trolleyPermit = res.trolleyPermit;
        sessionStorage.setItem('hm_trolley_permit', res.trolleyPermit);
      } else if (!state.world.hasTrolley && state.trolleyPermit) {
        state.trolleyPermit = '';
        sessionStorage.removeItem('hm_trolley_permit');
      }
      state.world.syncPeers(res.peers || []);
    } catch (err) {
      if (err.status === 409 && err.data?.authoritative) {
        const auth = err.data.authoritative;
        state.world.pos.x = auth.x;
        state.world.pos.z = auth.z;
        state.world.pos.floor = auth.floor || 1;
        state.world.setTrolley(!!auth.trolley, true);
        applyLangUI();
        if (err.message !== state.lastConflictMsg) {
          state.lastConflictMsg = err.message;
          toast(err.message, true);
        }
        state.presenceBackoffMs = Math.min(20000, Math.max(3000, (state.presenceBackoffMs || 2000) * 2));
      } else {
        state.presenceBackoffMs = Math.min(30000, Math.max(4000, (state.presenceBackoffMs || 2000) * 2) + Math.floor(Math.random() * 600));
      }
    } finally {
      state.presenceBusy = false;
    }
  })();
  return presenceInFlight;
}

async function init() {
  try {
    const cat = await api('/api/catalog');
    state.catalog = cat;
    state.allItems = [...(cat.products || []), ...(cat.mallProducts || [])];
    const deps = [...new Set(state.allItems.map((p) => p.department))];
    $('#category-filter').innerHTML += deps.map((d) => `<option>${d}</option>`).join('');
    const brands = [...new Set(state.allItems.map((p) => p.brand))];
    $('#brand-filter').innerHTML += brands.map((b) => `<option>${b}</option>`).join('');
  } catch (err) {
    toast(`Catalog load error: ${err.message}`, true);
  }

  state.world = new World($('#scene'), state.catalog, {
    quality: state.quality,
    autoPerformance: state.autoPerf,
    lang: state.lang,
    onNotice: (msg, err) => toast(msg, err),
    onFloorChange: (f) => {
      state.mapFloor = f;
      $('#map-floor').textContent = `Floor ${f} Map`;
      document.querySelectorAll('.mf-btn').forEach((b) => b.classList.toggle('active', +b.dataset.mapFloor === f));
      applyLangUI();
    },
    onPickProduct: (prod) => {
      if (!state.world.hasTrolley && state.world.pos.floor === 1) {
        state.world.setTrolley(true, false);
        applyLangUI();
        pushPresence();
      }
      addCart(prod, {}, true);
    },
    onInteract: (ev) => {
      if (ev.type === 'product') handleWorldItem(ev.product.id);
      else if (ev.type === 'checkout') startBilling();
      else if (ev.type === 'lift-panel') showLiftPanel(ev.liftId, ev.currentFloor);
    },
    onStats: (st) => {
      $('#fps-pill').textContent = `${st.fps} FPS • F${st.floor} • ${st.drawCalls} dc`;
      const z = zoneAt(state.world.pos.x, state.world.pos.z, st.floor);
      $('#location-name').textContent = floorLabel(st.floor);
      $('#location-detail').textContent = `Zone: ${z} • Preset: ${settingsFor(st.preset).label}`;
      applyLangUI();
      drawMinimap();

      const prompt = state.world.nearestPrompt;
      if (prompt) {
        $('#interaction').textContent = prompt.label;
        $('#interaction').classList.remove('hidden');
      } else {
        $('#interaction').classList.add('hidden');
      }
    },
  });

  window.__world = state.world;
  window.__pushPresence = pushPresence;
  await state.world.init();
  $('#lang-select').value = state.lang;
  applyLangUI();

  $('#enter').onclick = () => $('#welcome').classList.add('hidden');
  $('#quick').onclick = () => { $('#welcome').classList.add('hidden'); $('#world').classList.add('hidden'); $('#browse').classList.remove('hidden'); renderBrowse(); };
  $('#mode').onclick = () => {
    const showBrowse = $('#browse').classList.contains('hidden');
    $('#browse').classList.toggle('hidden', !showBrowse);
    $('#world').classList.toggle('hidden', showBrowse);
    if (showBrowse) renderBrowse();
  };
  $('#return-3d').onclick = () => { $('#browse').classList.add('hidden'); $('#world').classList.remove('hidden'); };
  $('#cart-button').onclick = showCart;
  $('#checkout-short').onclick = startBilling;
  $('#take-trolley').onclick = () => { state.world.toggleTrolley(); applyLangUI(); pushPresence(true); };
  $('#call-lift-btn').onclick = () => state.world.callLift(null, state.world.pos.floor);
  $('#cam-toggle').onclick = () => {
    state.world.mode = state.world.mode === 'first' ? 'third' : 'first';
    toast(`Camera: ${state.world.mode === 'third' ? 'Third-Person' : 'First-Person'}`);
  };
  $('#directory-btn').onclick = showDirectory;
  $('#floor-pill').onclick = showDirectory;
  $('#settings').onclick = showSettings;
  $('#account').onclick = showLogin;
  $('#help').onclick = () => $('#welcome').classList.remove('hidden');
  $('#map-toggle').onclick = () => $('#map-card').classList.toggle('hidden');
  $('#interaction').onclick = () => state.world.triggerPrimaryAction();
  $('#lang-select').onchange = (e) => { state.lang = e.target.value; localStorage.setItem('hm_lang', state.lang); state.world.setLanguage(state.lang); applyLangUI(); };
  document.querySelectorAll('.mf-btn').forEach((b) => {
    b.onclick = () => {
      state.mapFloor = +b.dataset.mapFloor;
      $('#map-floor').textContent = `Floor ${state.mapFloor} Map`;
      document.querySelectorAll('.mf-btn').forEach((x) => x.classList.toggle('active', x === b));
      drawMinimap();
    };
  });

  $('#search').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    if (!q) return $('#search-results').classList.add('hidden');
    const matches = state.allItems.filter((p) => `${p.name} ${p.brand} ${p.department}`.toLowerCase().includes(q)).slice(0, 8);
    $('#search-results').innerHTML = matches.length
      ? matches.map((p) => `<div class="sr-item" data-sr="${p.id}"><span>${itemName(p)} <small style="color:#38bdf8">(F${p.floor || 1})</small></span><b>Rs. ${p.price}</b></div>`).join('')
      : '<div class="sr-item">No matches</div>';
    $('#search-results').classList.remove('hidden');
    $('#search-results').querySelectorAll('[data-sr]').forEach((el) => {
      el.onclick = () => { $('#search-results').classList.add('hidden'); showProduct(el.dataset.sr); };
    });
  };
  $('#browse-search').oninput = renderBrowse;
  $('#category-filter').onchange = renderBrowse;
  $('#brand-filter').onchange = renderBrowse;
  $('#mobile-interact').onclick = () => state.world.triggerPrimaryAction();

  // Backoff-aware Presence schedule + clean disconnect beacon
  const schedulePresence = () => {
    const wait = state.presenceBackoffMs > 0 ? state.presenceBackoffMs : 4000;
    setTimeout(() => { pushPresence().finally(schedulePresence); }, wait);
  };
  pushPresence().finally(schedulePresence);

  window.addEventListener('beforeunload', () => {
    try {
      navigator.sendBeacon?.('/api/presence', JSON.stringify({ id: state.presenceId, leave: true }));
    } catch {}
  });
}

init();

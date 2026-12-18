'use strict';

/* ---------- Pure calculation helpers (also unit-tested in Node) ---------- */

const MAX_CENTS = 999999999;

/** "12.50", "$1,234.5", "12,5" -> integer cents. Invalid input -> 0. */
function parseCents(str) {
  let s = String(str == null ? '' : str).replace(/[^\d.,]/g, '');
  // A single comma followed by 1-2 digits is a decimal comma ("12,5").
  if (!s.includes('.') && /^\d*,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  s = s.replace(/,/g, '');
  const n = parseFloat(s);
  if (!isFinite(n) || n < 0) return 0;
  return Math.min(Math.round(n * 100), MAX_CENTS);
}

/** Tip percentage from the selected chip / custom field, clamped to 0-100. */
function tipPercent(tip, custom) {
  const raw = tip === 'custom' ? parseFloat(String(custom).replace(',', '.')) : Number(tip);
  if (!isFinite(raw)) return 0;
  return Math.min(Math.max(raw, 0), 100);
}

/** All money is integer cents so we never show 0.30000000000000004. */
function calculate(billCents, pct, people) {
  const n = Math.max(1, Math.floor(people) || 1);
  const tip = Math.round((billCents * pct) / 100);
  const total = billCents + tip;
  return {
    bill: billCents,
    tip,
    total,
    perPerson: Math.round(total / n),
    tipEach: Math.round(tip / n),
    people: n,
  };
}

if (typeof module !== 'undefined') {
  module.exports = { parseCents, tipPercent, calculate };
}

/* ---------- UI ---------- */

if (typeof document !== 'undefined') {
  (function () {
    const $ = (sel) => document.querySelector(sel);
    const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const fmt = (cents) => money.format(cents / 100);

    const STORE = 'tipcalc:v1';
    const TIPS = ['15', '18', '20', '25', 'custom'];
    const MAX_PEOPLE = 99;

    const state = { bill: '', tip: '18', custom: '', people: 1 };

    // Remember the last tip choice and party size (not the bill).
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
      if (TIPS.includes(saved.tip)) state.tip = saved.tip;
      if (typeof saved.custom === 'string') state.custom = saved.custom.slice(0, 6);
      if (Number.isInteger(saved.people) && saved.people >= 1 && saved.people <= MAX_PEOPLE) {
        state.people = saved.people;
      }
    } catch (e) { /* storage unavailable: fine */ }

    const save = () => {
      try {
        localStorage.setItem(STORE, JSON.stringify({ tip: state.tip, custom: state.custom, people: state.people }));
      } catch (e) { /* ignore */ }
    };

    const els = {
      bill: $('#bill'),
      custom: $('#custom'),
      customWrap: $('#custom-wrap'),
      people: $('#people'),
      minus: $('#minus'),
      plus: $('#plus'),
      bigLabel: $('#big-label'),
      big: $('#big'),
      rBill: $('#r-bill'),
      rPct: $('#r-pct'),
      rTip: $('#r-tip'),
      rTotal: $('#r-total'),
      rowTipEach: $('#row-tip-each'),
      rTipEach: $('#r-tip-each'),
      chips: document.querySelectorAll('input[name="tip"]'),
    };

    function render() {
      const pct = tipPercent(state.tip, state.custom);
      const r = calculate(parseCents(state.bill), pct, state.people);

      els.chips.forEach((c) => { c.checked = c.value === state.tip; });
      els.customWrap.hidden = state.tip !== 'custom';
      els.people.textContent = String(state.people);
      els.minus.disabled = state.people <= 1;
      els.plus.disabled = state.people >= MAX_PEOPLE;

      const split = r.people > 1;
      els.bigLabel.textContent = split ? 'Each person pays' : 'Total';
      els.big.textContent = fmt(split ? r.perPerson : r.total);
      els.rBill.textContent = fmt(r.bill);
      els.rPct.textContent = String(Math.round(pct * 100) / 100);
      els.rTip.textContent = fmt(r.tip);
      els.rTotal.textContent = fmt(r.total);
      els.rowTipEach.hidden = !split;
      els.rTipEach.textContent = fmt(r.tipEach);
    }

    els.bill.addEventListener('input', () => { state.bill = els.bill.value; render(); });
    els.bill.addEventListener('blur', () => {
      const c = parseCents(state.bill);
      if (c > 0) { state.bill = (c / 100).toFixed(2); els.bill.value = state.bill; }
      render();
    });

    els.chips.forEach((c) => c.addEventListener('change', () => {
      state.tip = c.value;
      save();
      render();
      if (state.tip === 'custom') els.custom.focus();
    }));

    els.custom.value = state.custom;
    els.custom.addEventListener('input', () => {
      state.custom = els.custom.value.replace(/[^\d.,]/g, '').slice(0, 6);
      if (els.custom.value !== state.custom) els.custom.value = state.custom;
      save();
      render();
    });

    els.minus.addEventListener('click', () => { state.people = Math.max(1, state.people - 1); save(); render(); });
    els.plus.addEventListener('click', () => { state.people = Math.min(MAX_PEOPLE, state.people + 1); save(); render(); });

    $('#clear').addEventListener('click', () => {
      state.bill = '';
      state.people = 1;
      els.bill.value = '';
      save();
      render();
      els.bill.focus();
    });

    render();

    /* ---------- Splash ---------- */
    const splash = $('#splash');
    if (document.documentElement.classList.contains('show-splash')) {
      try { sessionStorage.setItem('tipcalc:splash', '1'); } catch (e) { /* ignore */ }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let done = false;
      const dismiss = () => {
        if (done) return;
        done = true;
        splash.classList.add('hide');
        setTimeout(() => { splash.hidden = true; }, reduced ? 0 : 500);
      };
      splash.addEventListener('click', dismiss);
      setTimeout(dismiss, reduced ? 900 : 1900);
    } else {
      splash.hidden = true;
    }

    /* ---------- Online / offline status ---------- */
    const pill = $('#status');
    let offlineReady = false;
    function updateStatus() {
      if (!navigator.onLine) {
        pill.textContent = 'Offline';
        pill.dataset.state = 'offline';
        pill.hidden = false;
      } else if (offlineReady) {
        pill.textContent = 'Works offline';
        pill.dataset.state = 'ready';
        pill.hidden = false;
      } else {
        pill.hidden = true;
      }
    }
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();

    /* ---------- Service worker ---------- */
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW registration failed', err));
        navigator.serviceWorker.ready.then(() => { offlineReady = true; updateStatus(); });
      });
    }

    /* ---------- Install ---------- */
    const installBtn = $('#install');
    let deferredPrompt = null;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBtn.hidden = false;
    });

    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) { /* ignore */ }
      deferredPrompt = null;
      installBtn.hidden = true;
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      installBtn.hidden = true;
    });

    // iOS Safari has no install prompt; show a hint instead.
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (isIOS && !standalone) $('#ios-hint').hidden = false;
  })();
}

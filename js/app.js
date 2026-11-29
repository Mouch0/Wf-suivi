import * as S from './store.js';
import * as Sync from './sync.js';
import { CATS } from './tasks.js';
import { today, addDays, weekStart, fmtLong, fmtShort, fmtCountdown, nextDailyReset, nextWeeklyReset } from './util.js';

const COLOR = { p1: 'var(--p1)', p2: 'var(--p2)' };
const view = { tab: 'suivi', freq: 'd', filter: 'all', date: null }; // date null = « aujourd'hui »
const curDate = () => view.date || today();
const periodOf = (f, d) => (f === 'd' ? d : weekStart(d));
const other = () => S.PLAYERS.find((p) => p !== S.state.me);
const $main = document.getElementById('main');

// ---------- Mini helper DOM (textContent partout : pas d'injection via les noms) ----------
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // réservé aux SVG construits avec des nombres
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const initial = (name) => (name.trim()[0] || '?').toUpperCase();
const avatar = (pid) => h('div', { class: 'avatar', style: `--c:${COLOR[pid]}` }, initial(S.state.players[pid].name));
const bar = (p, pid) => h('div', { class: 'bar', style: `--c:${COLOR[pid]}`, role: 'progressbar', 'aria-valuenow': Math.round(p * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: `width:${Math.round(p * 100)}%` }));
const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 5"/></svg>';

// ---------- En-tête / navigation ----------
function renderStatus() {
  const btn = document.getElementById('sync');
  const st = Sync.status;
  const label = { ok: 'Synchronisé', syncing: 'Synchro…', off: 'Local', error: 'Erreur synchro' }[st.state] || '';
  btn.dataset.s = st.state;
  btn.title = st.msg || label;
  btn.querySelector('span').textContent = label;
  const el = document.getElementById('sync-msg');
  if (el) { el.textContent = st.msg || label; el.className = 'msg ' + (st.state === 'error' ? 'bad' : st.state === 'ok' ? 'ok' : ''); }
}

const ICONS = {
  suivi: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>',
  progression: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
  reglages: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};
function renderTabbar() {
  const nav = document.getElementById('tabbar');
  nav.replaceChildren(...[['suivi', 'Suivi'], ['progression', 'Progression'], ['reglages', 'Réglages']].map(([id, label]) =>
    h('button', { type: 'button', 'aria-current': view.tab === id ? 'page' : null, onclick: () => { view.tab = id; window.scrollTo(0, 0); renderAll(); } },
      h('span', { html: ICONS[id] }), label)));
}

// ---------- Onglet Suivi ----------
function resetsBar() {
  const upd = () => {
    const now = Date.now();
    d.textContent = fmtCountdown(nextDailyReset(now) - now);
    w.textContent = fmtCountdown(nextWeeklyReset(now) - now);
  };
  const d = h('b'), w = h('b');
  upd();
  const el = h('div', { class: 'resets', title: 'Resets du jeu : minuit UTC (1 h en hiver, 2 h en été, heure de Paris)' },
    h('span', {}, 'Reset jour dans ', d), h('span', {}, 'Reset semaine dans ', w));
  el.update = upd;
  return el;
}

function renderSuivi() {
  const f = view.freq, date = curDate(), per = periodOf(f, date);
  const isNow = per === periodOf(f, today());
  const step = f === 'd' ? 1 : 7;

  const rb = resetsBar();
  $main.append(rb);
  $main._tick = rb.update;

  $main.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Fréquence' },
    [['d', 'Quotidien'], ['w', 'Hebdomadaire']].map(([v, l]) =>
      h('button', { type: 'button', 'aria-pressed': view.freq === v, onclick: () => { view.freq = v; renderMain(); } }, l))));

  const title = f === 'd' ? (isNow ? 'Aujourd’hui' : fmtLong(per)) : `Semaine du ${fmtShort(per)}`;
  const sub = f === 'd' ? (isNow ? fmtLong(per) : 'Appuie pour revenir à aujourd’hui') : (isNow ? 'Cette semaine' : 'Appuie pour revenir à cette semaine');
  $main.append(h('div', { class: 'nav' },
    h('button', { type: 'button', 'aria-label': 'Précédent', onclick: () => { view.date = addDays(per, -step); renderMain(); } }, '‹'),
    h('button', { type: 'button', class: 'when', onclick: () => { view.date = null; renderMain(); } }, title, h('small', {}, sub)),
    h('button', { type: 'button', 'aria-label': 'Suivant', disabled: isNow, onclick: () => { const n = addDays(per, step); view.date = periodOf(f, n) >= periodOf(f, today()) ? null : n; renderMain(); } }, '›')));

  $main.append(summary(f, per));

  $main.append(h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtre' },
    [['all', 'Tout'], ['imp', '★ Importants'], ['short', '⚡ Rapides']].map(([id, l]) =>
      h('button', { type: 'button', class: 'chip', 'aria-pressed': view.filter === id, onclick: () => { view.filter = id; renderMain(); } }, l))));

  $main.append(taskList(f, per));
}

function summary(f, per) {
  const tasks = S.tasksFor(f);
  const card = h('section', { class: 'card' });
  for (const pid of S.PLAYERS) {
    const p = S.state.players[pid];
    const done = S.doneCount(pid, f, per, tasks);
    const st = f === 'd' ? S.streaks(pid).cur : 0;
    card.append(h('div', { class: 'pl', style: `--c:${COLOR[pid]}` },
      avatar(pid),
      h('div', {},
        h('div', { class: 'pl-name' }, p.name, h('span', { class: 'mr' }, `MR ${p.mr}`),
          pid === S.state.me && h('span', { class: 'you' }, 'toi'),
          st > 0 && h('span', { class: 'streak', title: 'Série de jours où toutes les tâches ★ sont faites' }, `🔥 ${st} j`)),
        bar(tasks.length ? done / tasks.length : 0, pid)),
      h('div', { class: 'pl-count' }, `${done}/${tasks.length}`)));
  }
  return card;
}

function taskList(f, per) {
  const keep = (t) => view.filter === 'all' || (view.filter === 'imp' && t.imp) || (view.filter === 'short' && t.short);
  const tasks = S.tasksFor(f).filter(keep);
  const wrap = h('div');
  if (!tasks.length) return h('div', { class: 'empty card' }, 'Aucune tâche ici. Ajoute-en dans Réglages.');
  const me = S.state.me, ot = other();
  for (const cat of [...CATS[f], { id: 'custom', label: 'Perso' }]) {
    const list = tasks.filter((t) => t.cat === cat.id);
    if (!list.length) continue;
    const done = list.filter((t) => S.isChecked(me, f, per, t.id)).length;
    const g = h('section', { class: 'card group' }, h('h3', {}, cat.label, h('span', {}, `${done}/${list.length}`)));
    for (const t of list) {
      const mine = S.isChecked(me, f, per, t.id), theirs = S.isChecked(ot, f, per, t.id);
      const on = S.state.players[ot].name;
      g.append(h('label', { class: 'task' + (mine ? ' done' : '') },
        h('input', { type: 'checkbox', checked: mine, onchange: () => S.toggle(f, per, t.id) }),
        h('span', { class: 'box', html: CHECK }),
        h('div', { class: 't-main' },
          h('div', { class: 't-title' }, t.label, t.imp && h('span', { class: 'badge imp', title: 'Important' }, '★'), t.short && h('span', { class: 'badge short', title: 'Rapide' }, '⚡')),
          t.note && h('div', { class: 't-note' }, t.note)),
        h('span', { class: 'who' + (theirs ? ' on' : ''), style: `--c:${COLOR[ot]}`, title: `${on} : ${theirs ? 'fait' : 'pas fait'}`, 'aria-label': `${on} : ${theirs ? 'fait' : 'pas fait'}` }, initial(on))));
    }
    wrap.append(g);
  }
  return wrap;
}

// ---------- Onglet Progression ----------
const ring = (p, pid) => {
  const c = 2 * Math.PI * 26;
  return h('div', { html: `<svg class="ring" viewBox="0 0 64 64" role="img" aria-label="${Math.round(p * 100)} %"><circle class="bg" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26" stroke="${COLOR[pid]}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/><text x="32" y="37.5">${Math.round(p * 100)}%</text></svg>` });
};

function renderProgression() {
  const td = today(), wk = weekStart(td);

  for (const pid of S.PLAYERS) {
    const p = S.state.players[pid], st = S.streaks(pid);
    $main.append(h('section', { class: 'card stat-card', style: `--c:${COLOR[pid]}` },
      h('div', { class: 'stat-head' }, avatar(pid), h('div', {}, h('div', { class: 'pl-name', style: 'margin:0' }, p.name, h('span', { class: 'mr' }, `MR ${p.mr}`)))),
      h('div', { class: 'stat-grid' },
        h('div', {}, ring(S.pct(pid, 'd', td), pid), h('div', { class: 'l' }, 'Aujourd’hui')),
        h('div', {}, ring(S.pct(pid, 'w', wk), pid), h('div', { class: 'l' }, 'Semaine')),
        h('div', {}, h('div', { class: 'n' }, `🔥 ${st.cur}`), h('div', { class: 'l' }, `Série · record ${st.best}`)),
        h('div', {}, h('div', { class: 'n' }, S.totalChecks(pid)), h('div', { class: 'l' }, 'Coches au total')))));
  }

  // 14 derniers jours
  const days = Array.from({ length: 14 }, (_, i) => addDays(td, i - 13));
  const W = 336, base = 120, ph = 104, left = 24, gw = (W - left - 2) / 14, bw = (gw - 4) / 2;
  let svg = `<svg class="chart" viewBox="0 0 ${W} 136" role="img" aria-label="Taux de tâches quotidiennes faites sur 14 jours">`;
  for (const v of [0, 0.5, 1]) svg += `<line class="grid" x1="${left}" x2="${W}" y1="${base - v * ph}" y2="${base - v * ph}"/><text class="axis" x="0" y="${base - v * ph + 3}">${v * 100}%</text>`;
  days.forEach((d, i) => {
    const x = left + i * gw + 2;
    S.PLAYERS.forEach((pid, j) => {
      const v = S.pct(pid, 'd', d), hgt = v * ph;
      svg += `<rect class="b${j + 1}" x="${(x + j * bw).toFixed(1)}" y="${(base - hgt).toFixed(1)}" width="${(bw - 1).toFixed(1)}" height="${hgt.toFixed(1)}" rx="1.5"/>`;
    });
    svg += `<text class="lbl${d === td ? ' now' : ''}" x="${(x + bw).toFixed(1)}" y="${base + 13}">${Number(d.slice(8))}</text>`;
  });
  svg += '</svg>';
  $main.append(h('section', { class: 'card' }, h('h2', {}, '14 derniers jours'), h('div', { html: svg }),
    h('div', { class: 'legend' }, S.PLAYERS.map((pid) => h('span', { style: `--c:${COLOR[pid]}` }, h('i'), S.state.players[pid].name)))));

  // Calendrier (5 semaines)
  const start = addDays(wk, -28);
  const heat = h('section', { class: 'card' }, h('h2', {}, 'Calendrier · 5 semaines'));
  const cols = h('div', { class: 'heat-wrap' });
  for (const pid of S.PLAYERS) {
    const cells = Array.from({ length: 35 }, (_, i) => {
      const d = addDays(start, i);
      if (d > td) return h('i', { class: 'fut' });
      const v = S.pct(pid, 'd', d);
      const lv = v === 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : v < 1 ? 3 : 4;
      return h('i', { class: `l${lv}${d === td ? ' td' : ''}`, title: `${fmtShort(d)} : ${Math.round(v * 100)} %` });
    });
    cols.append(h('div', { class: 'heat-col', style: `--c:${COLOR[pid]}` }, h('div', { class: 'nm' }, S.state.players[pid].name),
      h('div', { class: 'heat-days' }, [...'LMMJVSD'].map((d) => h('span', {}, d))), h('div', { class: 'heat' }, cells)));
  }
  heat.append(cols, h('div', { class: 'note' }, 'Une case = un jour, une ligne = une semaine. Plus c’est foncé, plus il y a de tâches quotidiennes faites.'));
  $main.append(heat);

  // Semaines
  const weeks = h('section', { class: 'card' }, h('h2', {}, 'Semaines'));
  for (let i = 0; i < 6; i++) {
    const w = addDays(wk, -7 * i);
    weeks.append(h('div', { class: 'week-row' },
      h('div', { class: 'muted' }, i === 0 ? 'Cette sem.' : fmtShort(w)),
      h('div', { class: 'bars' }, S.PLAYERS.map((pid) => bar(S.pct(pid, 'w', w), pid)))));
  }
  weeks.append(h('div', { class: 'note' }, 'Taux de tâches hebdomadaires faites. Les stats utilisent la liste de tâches actuelle.'));
  $main.append(weeks);
}

// ---------- Onglet Réglages ----------
function renderReglages() {
  const me = S.state.me;
  const p = S.state.players[me];

  // Profil
  const name = h('input', { type: 'text', value: p.name, maxlength: 24, autocomplete: 'off' });
  const mr = h('input', { type: 'number', value: p.mr, min: 0, max: 40, inputmode: 'numeric' });
  const pmsg = h('div', { class: 'msg', hidden: true });
  $main.append(h('section', { class: 'card' }, h('h2', {}, 'Mon profil'),
    h('div', { class: 'form' },
      h('div', { class: 'row' }, h('label', {}, 'Pseudo', name), h('label', { style: 'max-width:110px' }, 'Rang de maîtrise', mr)),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', onclick: () => { S.setProfile(name.value, mr.value); pmsg.hidden = false; pmsg.textContent = 'Enregistré ✓'; pmsg.className = 'msg ok'; } }, 'Enregistrer'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => { S.state.me = null; S.save(); renderAll(); } }, `Je ne suis pas ${p.name}`)),
      pmsg)));

  // Synchronisation
  const cfg = Sync.settings();
  const token = h('input', { type: 'password', value: cfg.token, placeholder: 'github_pat_…', autocomplete: 'off', spellcheck: 'false' });
  const repo = h('input', { type: 'text', value: cfg.repo, autocomplete: 'off', spellcheck: 'false' });
  const branch = h('input', { type: 'text', value: cfg.branch, autocomplete: 'off', spellcheck: 'false' });
  const msg = h('div', { id: 'sync-msg', class: 'msg' });
  const run = async () => {
    Sync.saveSettings({ token: token.value.trim(), repo: repo.value.trim(), branch: branch.value.trim() || 'data' });
    msg.textContent = 'Test en cours…'; msg.className = 'msg';
    const r = await Sync.checkAccess();
    if (r.ok) { await Sync.syncNow(); msg.textContent = Sync.status.state === 'error' ? Sync.status.msg : r.msg; msg.className = 'msg ' + (Sync.status.state === 'error' ? 'bad' : 'ok'); }
    else { msg.textContent = r.msg; msg.className = 'msg ' + (token.value.trim() ? 'bad' : ''); Sync.syncNow(); }
  };
  const invite = h('div', { class: 'form', hidden: !cfg.token });
  const linkBox = h('input', { type: 'text', readonly: true, hidden: true, 'aria-label': 'Lien d’invitation' });
  const imsg = h('div', { class: 'msg', hidden: true });
  invite.append(
    h('div', { class: 'help' }, 'Envoie ce lien à ton ami : il l’ouvre, choisit son nom, et c’est tout (pas de compte ni de token à gérer de son côté). Ne le poste pas publiquement : il contient l’accès en écriture.'),
    h('button', { type: 'button', class: 'btn primary', onclick: async () => {
      const link = Sync.inviteLink();
      linkBox.value = link; linkBox.hidden = false; linkBox.select();
      try { await navigator.clipboard.writeText(link); imsg.textContent = 'Lien copié ✓ — colle-le dans votre conversation.'; imsg.className = 'msg ok'; }
      catch { imsg.textContent = 'Copie le lien ci-dessus.'; imsg.className = 'msg'; }
      imsg.hidden = false;
    } }, 'Copier le lien d’invitation'),
    linkBox, imsg);

  $main.append(h('section', { class: 'card' }, h('h2', {}, 'Synchronisation'),
    h('div', { class: 'help' },
      'Pour que vous voyiez chacun la progression de l’autre. À faire une seule fois, par la personne qui gère le dépôt GitHub ; l’autre joueur n’a rien à configurer (voir l’invitation plus bas).',
      h('ol', {},
        h('li', { html: 'Ouvre <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>' }),
        h('li', {}, 'Repository access : « Only select repositories » → ce dépôt.'),
        h('li', {}, 'Permissions → Repository → Contents : « Read and write ».'),
        h('li', {}, 'Génère, copie le token et colle-le ci-dessous.'))),
    h('div', { class: 'form' },
      h('label', {}, 'Token', token),
      h('details', {}, h('summary', { class: 'help' }, 'Avancé'), h('div', { class: 'row', style: 'margin-top:8px' }, h('label', {}, 'Dépôt', repo), h('label', {}, 'Branche de données', branch))),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn primary', onclick: async () => { await run(); invite.hidden = !Sync.settings().token; } }, 'Enregistrer & tester'),
        h('button', { type: 'button', class: 'btn ghost', onclick: async () => { token.value = ''; await run(); invite.hidden = true; } }, 'Retirer le token')),
      msg)));
  $main.append(h('section', { class: 'card' }, h('h2', {}, 'Inviter mon ami'), invite,
    !cfg.token && h('div', { class: 'help' }, 'Enregistre d’abord ton token ci-dessus : le lien d’invitation apparaîtra ici.')));
  renderStatus();

  // Tâches
  const tl = h('section', { class: 'card' }, h('h2', {}, 'Tâches'),
    h('div', { class: 'help' }, 'Désactive ce qui ne t’intéresse pas, ou change ce qui est ★ important (les tâches ★ valident la journée pour la série 🔥). Ces réglages sont partagés entre vous deux.'));
  for (const [f, label] of [['d', 'Quotidien'], ['w', 'Hebdomadaire']]) {
    tl.append(h('div', { class: 'subh' }, label));
    for (const t of S.allTasks().filter((x) => x.freq === f)) {
      const off = S.isDisabled(t.id);
      tl.append(h('div', { class: 'tl' + (off ? ' off' : '') },
        h('button', { type: 'button', class: 'star', 'aria-pressed': !!t.imp, 'aria-label': `Important : ${t.label}`, title: 'Important', onclick: () => S.setImportant(t.id, !t.imp) }, '★'),
        h('div', { class: 'lb' }, t.label, t.short && ' ⚡', t.custom && h('small', {}, ' · perso')),
        t.custom && h('button', { type: 'button', class: 'btn small ghost', onclick: () => { if (confirm(`Supprimer « ${t.label} » pour vous deux ?`)) S.removeCustom(t.id); } }, 'Suppr.'),
        h('input', { type: 'checkbox', class: 'sw', checked: !off, 'aria-label': `Activer : ${t.label}`, onchange: (e) => S.setDisabled(t.id, !e.target.checked) })));
    }
  }
  const nl = h('input', { type: 'text', placeholder: 'Ex. : Farmer des Kuva', maxlength: 60, autocomplete: 'off' });
  const nf = h('select', {}, h('option', { value: 'd' }, 'Quotidienne'), h('option', { value: 'w' }, 'Hebdomadaire'));
  const ni = h('input', { type: 'checkbox' }), ns = h('input', { type: 'checkbox' });
  tl.append(h('div', { class: 'subh' }, 'Ajouter une tâche perso'),
    h('div', { class: 'form' }, nl,
      h('div', { class: 'row' }, nf,
        h('label', { class: 'check' }, ni, '★ importante'), h('label', { class: 'check' }, ns, '⚡ rapide')),
      h('button', { type: 'button', class: 'btn primary', onclick: () => { if (nl.value.trim()) S.addCustom(nl.value, nf.value, ni.checked, ns.checked); } }, 'Ajouter')));
  $main.append(tl);

  $main.append(h('section', { class: 'card' }, h('h2', {}, 'À savoir'),
    h('div', { class: 'help' },
      'Les jours et semaines suivent les resets du jeu (minuit UTC, semaine du lundi). Tu peux remonter dans le temps avec les flèches de l’onglet Suivi si tu as oublié de cocher. Sans synchronisation, tout reste sur cet appareil.')));
}

// ---------- Choix du joueur ----------
function renderModal() {
  const m = document.getElementById('modal');
  if (S.state.me) { m.replaceChildren(); return; }
  m.replaceChildren(h('div', { class: 'overlay' }, h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Qui es-tu ?' },
    h('h2', {}, 'Qui es-tu ?'),
    h('p', {}, 'Tu ne cocheras que tes propres tâches. Tu pourras changer ton pseudo dans Réglages.'),
    S.PLAYERS.map((pid) => h('button', { type: 'button', class: 'pick', style: `--c:${COLOR[pid]}`, onclick: () => { S.setMe(pid); Sync.syncNow(); } },
      avatar(pid), h('div', {}, h('b', {}, S.state.players[pid].name), h('small', {}, `MR ${S.state.players[pid].mr}`)))))));
}

// ---------- Rendu global ----------
function renderMain() {
  $main.replaceChildren();
  $main._tick = null;
  if (!S.state.me) return;
  document.documentElement.style.setProperty('--mine', COLOR[S.state.me]);
  ({ suivi: renderSuivi, progression: renderProgression, reglages: renderReglages })[view.tab]();
}
function renderAll() { renderTabbar(); renderModal(); renderMain(); renderStatus(); }

// Évite d'effacer un champ en cours de saisie quand une synchro met l'état à jour.
const typing = () => {
  const a = document.activeElement;
  return a && a.tagName === 'INPUT' && ['text', 'password', 'number'].includes(a.type) && $main.contains(a);
};
S.subscribe(() => { renderModal(); if (!typing()) renderMain(); });
Sync.onStatus(renderStatus);
document.getElementById('sync').addEventListener('click', () => { view.tab = 'reglages'; renderAll(); Sync.syncNow(); });

let lastDay = today();
setInterval(() => {
  if (today() !== lastDay) { lastDay = today(); renderMain(); }
  else if ($main._tick) $main._tick();
}, 20000);

Sync.applyInvite();
window.addEventListener('hashchange', () => { if (Sync.applyInvite()) { renderAll(); Sync.syncNow(); } });
renderAll();
Sync.start();

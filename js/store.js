// État de l'appli : profils, coches, config partagée. Persisté en localStorage,
// synchronisé via sync.js (fichiers JSON sur une branche GitHub).
import { DEFAULT_TASKS } from './tasks.js';
import { today, addDays } from './util.js';

const LS = 'wfs:v1';
export const PLAYERS = ['p1', 'p2'];
const DEFAULTS = { p1: { name: 'Guillaume', mr: 22 }, p2: { name: 'Mouch0', mr: 16 } };

const blank = (id) => ({ name: DEFAULTS[id].name, mr: DEFAULTS[id].mr, metaTs: 0, checks: {} });
const fresh = () => ({
  me: null,
  players: { p1: blank('p1'), p2: blank('p2') },
  // custom: {id:{id,label,freq,imp,short,ts,del}} ; disabled / imp : {taskId: ±timestamp}
  config: { custom: {}, disabled: {}, imp: {} },
  dirty: { p1: 0, p2: 0, config: 0 },
});

function load() {
  const s = fresh();
  try {
    const raw = JSON.parse(localStorage.getItem(LS) || 'null');
    if (raw) {
      s.me = PLAYERS.includes(raw.me) ? raw.me : null;
      for (const id of PLAYERS) Object.assign(s.players[id], raw.players?.[id] || {});
      Object.assign(s.config, raw.config || {});
      Object.assign(s.dirty, raw.dirty || {});
    }
  } catch { /* stockage indisponible ou corrompu : on repart de zéro */ }
  return s;
}
export const state = load();

const listeners = new Set();
const localHooks = new Set();
export const subscribe = (fn) => listeners.add(fn);
export const onLocalChange = (fn) => localHooks.add(fn);
export const emit = () => listeners.forEach((fn) => fn());

export function save() {
  try { localStorage.setItem(LS, JSON.stringify(state)); } catch { /* ignore */ }
}
function touch(name) {
  state.dirty[name] = (state.dirty[name] || 0) + 1;
  save();
  emit();
  localHooks.forEach((fn) => fn(name));
}
export function clearDirty(name, version) {
  if (state.dirty[name] === version) { state.dirty[name] = 0; save(); }
}

// ---------- Tâches ----------
export function allTasks() {
  const out = DEFAULT_TASKS.map((t) => ({ ...t }));
  Object.values(state.config.custom)
    .filter((c) => !c.del)
    .sort((a, b) => a.ts - b.ts)
    .forEach((c) => out.push({ id: c.id, freq: c.freq, cat: 'custom', label: c.label, imp: !!c.imp, short: !!c.short, custom: true }));
  return out.map((t) => {
    const ov = state.config.imp[t.id];
    return ov ? { ...t, imp: ov > 0 } : t;
  });
}
export const isDisabled = (id) => (state.config.disabled[id] || 0) > 0;
export const tasksFor = (freq) => allTasks().filter((t) => t.freq === freq && !isDisabled(t.id));

// ---------- Coches ----------
// Clé = "d:<jour>:<tâche>" ou "w:<lundi>:<tâche>" ; valeur = ±timestamp (positif = coché).
// Le timestamp permet une fusion « dernier écrit gagne » entre appareils sans conflit.
export const key = (freq, period, id) => `${freq}:${period}:${id}`;
export const isChecked = (pid, freq, period, id) => (state.players[pid].checks[key(freq, period, id)] || 0) > 0;

export function toggle(freq, period, id) {
  const p = state.players[state.me];
  const k = key(freq, period, id);
  const old = p.checks[k] || 0;
  const ts = Math.max(Date.now(), Math.abs(old) + 1);
  p.checks[k] = old > 0 ? -ts : ts;
  touch(state.me);
}

export function setMe(id) { state.me = id; save(); emit(); }

export function setProfile(name, mr) {
  const p = state.players[state.me];
  p.name = String(name || '').trim().slice(0, 24) || DEFAULTS[state.me].name;
  p.mr = clampMr(mr);
  p.metaTs = Date.now();
  touch(state.me);
}
const clampMr = (v) => Math.min(40, Math.max(0, parseInt(v, 10) || 0));

// ---------- Config partagée ----------
const stamp = (map, id, on) => {
  const ts = Math.max(Date.now(), Math.abs(map[id] || 0) + 1);
  map[id] = on ? ts : -ts;
};
export function setDisabled(id, off) { stamp(state.config.disabled, id, off); touch('config'); }
export function setImportant(id, on) { stamp(state.config.imp, id, on); touch('config'); }
export function addCustom(label, freq, imp, short) {
  const id = 'c_' + Math.random().toString(36).slice(2, 8);
  state.config.custom[id] = { id, label: String(label).trim().slice(0, 60), freq: freq === 'w' ? 'w' : 'd', imp: !!imp, short: !!short, ts: Date.now() };
  touch('config');
}
export function removeCustom(id) {
  const c = state.config.custom[id];
  if (c) { c.del = true; c.ts = Math.max(Date.now(), c.ts + 1); touch('config'); }
}

// ---------- Fusion / export (utilisés par sync.js) ----------
function prune(checks) {
  const limit = addDays(today(), -10);
  for (const [k, v] of Object.entries(checks)) if (v < 0 && k.split(':')[1] < limit) delete checks[k];
}
export function exportPlayer(pid) {
  const p = state.players[pid];
  prune(p.checks);
  return { v: 1, name: p.name, mr: p.mr, metaTs: p.metaTs, checks: p.checks };
}
export const exportConfig = () => ({ v: 1, ...JSON.parse(JSON.stringify(state.config)) });

export function mergePlayer(pid, remote) {
  if (!remote || typeof remote !== 'object') return false;
  const p = state.players[pid];
  let changed = false;
  if ((remote.metaTs || 0) > (p.metaTs || 0)) {
    p.name = String(remote.name || p.name).slice(0, 24);
    p.mr = clampMr(remote.mr);
    p.metaTs = remote.metaTs;
    changed = true;
  }
  for (const [k, v] of Object.entries(remote.checks || {})) {
    if (typeof v !== 'number' || !/^[dw]:\d{4}-\d{2}-\d{2}:\w+$/.test(k)) continue;
    if (Math.abs(v) > Math.abs(p.checks[k] || 0)) { p.checks[k] = v; changed = true; }
  }
  if (changed) save();
  return changed;
}

export function mergeConfig(remote) {
  if (!remote || typeof remote !== 'object') return false;
  const c = state.config;
  let changed = false;
  for (const [id, r] of Object.entries(remote.custom || {})) {
    if (!r || typeof r.ts !== 'number' || !/^c_\w+$/.test(id)) continue;
    if (!c.custom[id] || r.ts > c.custom[id].ts) {
      c.custom[id] = { id, label: String(r.label || '').slice(0, 60), freq: r.freq === 'w' ? 'w' : 'd', imp: !!r.imp, short: !!r.short, ts: r.ts, del: !!r.del };
      changed = true;
    }
  }
  for (const map of ['disabled', 'imp']) {
    for (const [id, v] of Object.entries(remote[map] || {})) {
      if (typeof v === 'number' && Math.abs(v) > Math.abs(c[map][id] || 0)) { c[map][id] = v; changed = true; }
    }
  }
  if (changed) save();
  return changed;
}

// ---------- Statistiques ----------
export function doneCount(pid, freq, period, tasks = tasksFor(freq)) {
  let n = 0;
  for (const t of tasks) if (isChecked(pid, freq, period, t.id)) n++;
  return n;
}
export function pct(pid, freq, period) {
  const tasks = tasksFor(freq);
  return tasks.length ? doneCount(pid, freq, period, tasks) / tasks.length : 0;
}

// Une journée est « validée » quand toutes les tâches importantes (★) sont faites
// (ou toutes les tâches s'il n'y a aucune ★).
function dayValid(pid, date, tasks) {
  const imp = tasks.filter((t) => t.imp);
  const set = imp.length ? imp : tasks;
  return set.length > 0 && set.every((t) => isChecked(pid, 'd', date, t.id));
}
export function streaks(pid) {
  const td = today();
  const tasks = tasksFor('d');
  let earliest = td;
  for (const k of Object.keys(state.players[pid].checks)) {
    if (k[0] === 'd') { const d = k.split(':')[1]; if (d < earliest) earliest = d; }
  }
  let best = 0, run = 0;
  for (let d = earliest; d <= td; d = addDays(d, 1)) {
    run = dayValid(pid, d, tasks) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  let cur = 0;
  let d = dayValid(pid, td, tasks) ? td : addDays(td, -1);
  while (d >= earliest && dayValid(pid, d, tasks)) { cur++; d = addDays(d, -1); }
  return { cur, best };
}
export const totalChecks = (pid) => Object.values(state.players[pid].checks).filter((v) => v > 0).length;

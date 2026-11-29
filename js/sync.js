// Synchronisation via l'API GitHub : chaque joueur écrit SON fichier (data/p1.json ou
// data/p2.json) + un fichier partagé data/config.json, sur une branche dédiée (« data »)
// pour ne pas redéclencher le déploiement du site à chaque coche.
import * as S from './store.js';

const KEY = 'wfs:settings';
const API = 'https://api.github.com';

export function defaults() {
  let repo = 'Mouch0/Wf-suivi';
  const m = location.hostname.match(/^([^.]+)\.github\.io$/);
  const first = location.pathname.split('/')[1];
  if (m && first) repo = `${m[1]}/${first}`;
  return { token: '', repo, branch: 'data' };
}
export function settings() {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return defaults(); }
}
export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  for (const k of Object.keys(etags)) delete etags[k];
}

export const status = { state: 'off', msg: '', lastOk: 0 };
const statusListeners = new Set();
export const onStatus = (fn) => statusListeners.add(fn);
function setStatus(state, msg = '') {
  status.state = state; status.msg = msg;
  if (state === 'ok' || state === 'off') status.lastOk = Date.now();
  statusListeners.forEach((fn) => fn());
}

const etags = {};
const enc = (str) => {
  let bin = '';
  new TextEncoder().encode(str).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
const dec = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

function gh(path, { method = 'GET', body, etag } = {}) {
  const s = settings();
  const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (s.token) headers.Authorization = `Bearer ${s.token}`;
  if (etag) headers['If-None-Match'] = etag;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
}

async function apiError(res) {
  let detail = '';
  try { detail = (await res.json()).message || ''; } catch { /* ignore */ }
  if (res.status === 401) return new Error('Token invalide ou expiré.');
  if (res.status === 403 && /rate limit/i.test(detail)) return new Error('Limite de requêtes GitHub atteinte, réessaie dans quelques minutes (ajoute un token pour l’augmenter).');
  if (res.status === 403) return new Error('Accès refusé : le token doit avoir « Contents : Read and write » sur le dépôt.');
  if (res.status === 404) return new Error('Dépôt introuvable ou token sans accès à ce dépôt.');
  return new Error(`GitHub ${res.status} ${detail}`.trim());
}

async function getFile(name, useEtag) {
  const s = settings();
  const res = await gh(`/repos/${s.repo}/contents/data/${name}.json?ref=${encodeURIComponent(s.branch)}`, { etag: useEtag ? etags[name] : null });
  if (res.status === 304) return { unchanged: true };
  if (res.status === 404) return { missing: true }; // fichier ou branche pas encore créés
  if (!res.ok) throw await apiError(res);
  const j = await res.json();
  etags[name] = res.headers.get('ETag');
  let data = null;
  try { data = JSON.parse(dec(j.content)); } catch { /* fichier illisible : ignoré */ }
  return { sha: j.sha, data };
}

async function ensureBranch() {
  const s = settings();
  const br = await gh(`/repos/${s.repo}/branches/${encodeURIComponent(s.branch)}`);
  if (br.ok) return;
  if (br.status !== 404) throw await apiError(br);
  const repo = await gh(`/repos/${s.repo}`);
  if (!repo.ok) throw await apiError(repo);
  const def = (await repo.json()).default_branch;
  const ref = await gh(`/repos/${s.repo}/git/ref/heads/${encodeURIComponent(def)}`);
  if (!ref.ok) throw await apiError(ref);
  const sha = (await ref.json()).object.sha;
  const mk = await gh(`/repos/${s.repo}/git/refs`, { method: 'POST', body: { ref: `refs/heads/${s.branch}`, sha } });
  if (!mk.ok && mk.status !== 422) throw await apiError(mk); // 422 = existe déjà
}

function putFile(name, payload, sha) {
  const s = settings();
  const body = { message: `maj ${name}`, content: enc(JSON.stringify(payload)), branch: s.branch };
  if (sha) body.sha = sha;
  return gh(`/repos/${s.repo}/contents/data/${name}.json`, { method: 'PUT', body });
}

const mergeInto = (name, data) => (name === 'config' ? S.mergeConfig(data) : S.mergePlayer(name, data));

async function pushOne(name) {
  const version = S.state.dirty[name];
  let branchChecked = false;
  for (let i = 0; i < 4; i++) {
    const r = await getFile(name, false);
    if (r.data) mergeInto(name, r.data);
    const payload = name === 'config' ? S.exportConfig() : S.exportPlayer(name);
    const res = await putFile(name, payload, r.sha);
    if (res.ok) { delete etags[name]; S.clearDirty(name, version); return; }
    if (res.status === 409 || res.status === 422) continue; // sha périmé : on refusionne
    if (res.status === 404 && !branchChecked) { branchChecked = true; await ensureBranch(); continue; }
    throw await apiError(res);
  }
  throw new Error('Conflit de synchronisation, nouvel essai au prochain cycle.');
}

async function pullAll() {
  let changed = false;
  for (const name of ['p1', 'p2', 'config']) {
    const r = await getFile(name, true);
    if (r.data) changed = mergeInto(name, r.data) || changed;
  }
  if (changed) S.emit();
}

let busy = false, again = false, timer = null;
export async function syncNow() {
  if (busy) { again = true; return; }
  busy = true;
  const hasToken = !!settings().token;
  setStatus('syncing');
  try {
    if (hasToken) {
      for (const name of [S.state.me, 'config']) if (name && S.state.dirty[name]) await pushOne(name);
    }
    await pullAll();
    setStatus(hasToken ? 'ok' : 'off', hasToken ? '' : 'Lecture seule : ajoute un token pour envoyer ta progression.');
  } catch (e) {
    setStatus('error', navigator.onLine ? e.message : 'Hors ligne : les coches sont gardées sur cet appareil.');
  } finally {
    busy = false;
    if (again) { again = false; schedule(300); }
  }
}

export function schedule(ms = 1200) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

/** Vérifie le token / le dépôt (bouton « Enregistrer & tester »). */
export async function checkAccess() {
  const s = settings();
  if (!s.token) return { ok: false, msg: 'Aucun token : l’appli reste en local + lecture des données de l’autre joueur.' };
  try {
    const res = await gh(`/repos/${s.repo}`);
    if (!res.ok) return { ok: false, msg: (await apiError(res)).message };
    const j = await res.json();
    if (j.permissions && !j.permissions.push) return { ok: false, msg: 'Le token n’a pas le droit d’écrire dans ce dépôt.' };
    await ensureBranch();
    return { ok: true, msg: `Connecté à ${j.full_name} (branche « ${s.branch} »).` };
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}

/** Lien d'invitation : <site>/#t=<token>&r=<dépôt>&b=<branche>. Le fragment (#…) n'est jamais
 *  envoyé à un serveur ; on l'enregistre puis on l'efface de la barre d'adresse. */
export function inviteLink() {
  const s = settings();
  if (!s.token) return '';
  const p = new URLSearchParams({ t: s.token, r: s.repo, b: s.branch });
  return `${location.origin}${location.pathname}#${p}`;
}
export function applyInvite() {
  if (!location.hash.includes('t=')) return false;
  const p = new URLSearchParams(location.hash.slice(1));
  const t = p.get('t');
  if (!t) return false;
  saveSettings({ token: t, repo: p.get('r') || defaults().repo, branch: p.get('b') || 'data' });
  history.replaceState(null, '', location.pathname + location.search);
  return true;
}

export function start() {
  S.onLocalChange(() => schedule());
  setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });
  window.addEventListener('online', () => syncNow());
  syncNow();
}

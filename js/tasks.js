// Tâches par défaut. Pour en ajouter / modifier de façon permanente, éditer cette liste
// (ou utiliser « Réglages → Tâches » pour activer, désactiver ou ajouter des tâches perso).
//   freq : 'd' = quotidienne, 'w' = hebdomadaire
//   imp  : tâche importante (★) — sert à valider la journée pour la série 🔥
//   short: tâche rapide (⚡)
export const CATS = {
  d: [
    { id: 'missions', label: 'Missions' },
    { id: 'rep', label: 'Réputation & bounties' },
    { id: 'loot', label: 'Loot & boutiques' },
  ],
  w: [
    { id: 'major', label: 'Missions majeures' },
    { id: 'shops', label: 'Boutiques & extras' },
  ],
};

export const DEFAULT_TASKS = [
  // ---------- Quotidien ----------
  { id: 'sortie', freq: 'd', cat: 'missions', label: 'Sortie', note: '3 missions enchaînées', imp: true },
  { id: 'cauchemar', freq: 'd', cat: 'missions', label: 'Missions Cauchemar', imp: true },
  { id: 'incursions', freq: 'd', cat: 'missions', label: 'Incursions Voie d’Acier', note: '5 missions · Essence d’Acier' },
  { id: 'nightwave_d', freq: 'd', cat: 'missions', label: 'Acte quotidien Nightwave', short: true },

  { id: 'syndicats', freq: 'd', cat: 'rep', label: 'Réputation des syndicats', note: 'Atteindre le plafond du jour', imp: true },
  { id: 'cetus', freq: 'd', cat: 'rep', label: 'Bounties Cetus', note: 'Plains of Eidolon', imp: true },
  { id: 'fortuna', freq: 'd', cat: 'rep', label: 'Bounties Fortuna', note: 'Orb Vallis', imp: true },
  { id: 'deimos', freq: 'd', cat: 'rep', label: 'Bounties Deimos', note: 'Cambion Drift' },

  { id: 'reliques', freq: 'd', cat: 'loot', label: '1 relique de chaque ère', note: 'Lith · Meso · Neo · Axi — farmer puis ouvrir' },
  { id: 'darvo', freq: 'd', cat: 'loot', label: 'Offre du jour de Darvo', short: true },
  { id: 'connexion', freq: 'd', cat: 'loot', label: 'Récompense de connexion', short: true },

  // ---------- Hebdomadaire ----------
  { id: 'deep_arch', freq: 'w', cat: 'major', label: 'Deep Archimedea', imp: true },
  { id: 'temporal_arch', freq: 'w', cat: 'major', label: 'Temporal Archimedea', imp: true },
  { id: 'circuit', freq: 'w', cat: 'major', label: 'Circuit (Duviri)', imp: true },
  { id: 'circuit_sp', freq: 'w', cat: 'major', label: 'Circuit Voie d’Acier', imp: true },
  { id: 'archon', freq: 'w', cat: 'major', label: 'Traque de l’Archonte', imp: true },
  { id: 'kahl', freq: 'w', cat: 'major', label: 'Mission hebdo de Kahl', note: 'Garnison de Kahl' },
  { id: 'netracells', freq: 'w', cat: 'major', label: 'Netracells', note: '5 missions' },

  { id: 'nightwave_w', freq: 'w', cat: 'shops', label: 'Actes hebdo Nightwave', imp: true },
  { id: 'teshin', freq: 'w', cat: 'shops', label: 'Essence d’Acier chez Teshin', short: true },
  { id: 'baro', freq: 'w', cat: 'shops', label: 'Baro Ki’Teer', note: 'Passe toutes les 2 semaines', short: true },
];

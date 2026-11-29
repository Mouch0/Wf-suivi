# WF Suivi

Suivi quotidien / hebdomadaire Warframe à deux : on coche ses tâches, on voit la progression de l'autre, séries 🔥, stats et calendrier. Site 100 % statique (HTML/CSS/JS, aucune dépendance), prévu pour GitHub Pages et utilisable sur téléphone.

## Mise en ligne (une seule fois)

1. Sur GitHub : **Settings → Pages → Build and deployment** → Source : *Deploy from a branch* → branche `main` (ou la branche où se trouve le code), dossier `/ (root)`.
2. Le site est alors disponible sur `https://<ton-pseudo>.github.io/Wf-suivi/`.

> Les fichiers locaux ne se lancent pas en double-cliquant (modules JS) : pour tester en local, `python3 -m http.server` puis http://localhost:8000.

## Synchronisation entre vous deux (une seule fois par appareil)

GitHub Pages est statique : la synchro passe par l'API GitHub. Chaque joueur écrit **son propre fichier** (`data/p1.json` / `data/p2.json`) sur une branche dédiée `data` (créée automatiquement, ça ne redéploie donc pas le site à chaque coche).

1. Va sur <https://github.com/settings/personal-access-tokens/new>.
2. *Repository access* → *Only select repositories* → ce dépôt. *Permissions → Contents* : **Read and write**.
3. Copie le token, ouvre le site → **Réglages → Synchronisation** → colle-le → **Enregistrer & tester**.

Le token reste dans le navigateur de l'appareil. Sans token, le site fonctionne en local (et lit les données de l'autre, le dépôt étant public).

## Fonctionnement

- **Resets** : ceux du jeu — quotidien à 00:00 UTC, hebdomadaire le lundi 00:00 UTC.
- **★ Important / ⚡ Rapide** : filtres pour s'y retrouver. Une journée est « validée » (série 🔥) quand toutes les tâches ★ sont faites.
- **Historique** : flèches ‹ › pour cocher un jour oublié.
- **Tâches** : liste par défaut dans [`js/tasks.js`](js/tasks.js) ; dans Réglages on peut les activer/désactiver, changer leur ★ et ajouter des tâches perso (partagé entre vous).
- **Fusion** : chaque coche porte un horodatage, donc plusieurs appareils pour un même joueur se fusionnent sans conflit.

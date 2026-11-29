# WF Suivi

Suivi quotidien / hebdomadaire Warframe à deux : on coche ses tâches, on voit la progression de l'autre, séries 🔥, stats et calendrier. Site 100 % statique (HTML/CSS/JS, aucune dépendance), prévu pour GitHub Pages et utilisable sur téléphone.

## Mise en ligne (une seule fois)

1. **Dépôt public** : Settings → General → Danger Zone → *Change visibility* → Public (GitHub Pages gratuit l'exige).
2. **Settings → Pages → Build and deployment** → Source : *Deploy from a branch* → branche `main` (ou la branche où se trouve le code), dossier `/ (root)` → Save.
3. Le site est disponible au bout d'une minute sur `https://<ton-pseudo>.github.io/Wf-suivi/`.

> En local, les modules JS ne se lancent pas en double-cliquant : `python3 -m http.server` puis http://localhost:8000.

## Synchronisation entre vous deux

GitHub Pages est statique : la synchro passe par l'API GitHub. Chaque joueur écrit **son propre fichier** (`data/p1.json` / `data/p2.json`) sur une branche `data` créée automatiquement (ça ne redéploie pas le site à chaque coche).

**Toi (propriétaire du dépôt), une seule fois :**
1. <https://github.com/settings/personal-access-tokens/new> → *Only select repositories* → ce dépôt → Permissions → *Contents* : **Read and write**.
2. Site → **Réglages → Synchronisation** → colle le token → **Enregistrer & tester**.

**Ton ami (sans compte GitHub) :** dans Réglages → **Inviter mon ami**, copie le lien d'invitation et envoie-le-lui. Il l'ouvre, choisit son nom : c'est tout. Le token est dans la partie `#…` du lien (jamais envoyée à un serveur, effacée de la barre d'adresse dès l'ouverture) ; ne poste pas ce lien publiquement.

## Fonctionnement

- **Resets** : ceux du jeu — quotidien à 00:00 UTC, hebdomadaire le lundi 00:00 UTC.
- **★ Important / ⚡ Rapide** : filtres pour s'y retrouver. Une journée est « validée » (série 🔥) quand toutes les tâches ★ sont faites.
- **Historique** : flèches ‹ › pour cocher un jour oublié.
- **Tâches** : liste par défaut dans [`js/tasks.js`](js/tasks.js) ; dans Réglages on peut les activer/désactiver, changer leur ★ et ajouter des tâches perso (partagé entre vous).
- **Fusion** : chaque coche porte un horodatage, donc plusieurs appareils pour un même joueur se fusionnent sans conflit.

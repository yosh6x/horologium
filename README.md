# Horologium

Atelier horloger personnel, pensé pour le téléphone : fiches de montres et de mouvements avec sources et niveaux de confiance, restaurations (étapes, pièces, temps, photos), finances simples.

**Version 2 (phase 1, hors ligne).** Application web installable (PWA). Toutes les données, photos comprises, restent dans le stockage local du navigateur (IndexedDB) du téléphone : rien n'est envoyé sur un serveur. Sauvegarde et restauration par fichier JSON depuis l'onglet Plus.

## Identifier (v2.1)
Dossiers d'identification depuis l'accueil, l'onglet Plus ou une fiche de montre : photos par zone (cadran, fond, mouvement…), indices recopiés à la main, photos utiles suggérées, propositions à retenir, corriger ou rejeter. Une proposition retenue devient une attestation sur la fiche (source, date, confiance) ; « Confirmé » exige une vérification nommée.

Analyse IA sans clé ni serveur : l'application partage les photos et une consigne vers l'appli Claude (partage du téléphone), puis on recolle la réponse JSON. La réponse brute est conservée ; une proposition de Claude arrive au plus « probable ».

## Installer
- iPhone : ouvrir l'adresse GitHub Pages dans Safari, Partager › « Sur l'écran d'accueil ».
- Android : ouvrir dans Chrome, menu › « Installer l'application ».

## Contenu
- `index.html` : l'application (HTML, CSS et JS sans dépendance, polices Google mises en cache).
- `sw.js` : service worker, met l'application en cache pour l'usage hors ligne. Changer `VERSION` à chaque publication.
- `manifest.webmanifest`, icônes.
- `outils/` : source de l'artefact Claude d'origine, `identifier.js` (espace Identifier) et script `build.py` qui produit `index.html` en remplaçant le stockage de l'artefact par IndexedDB.

## Limites connues
- Pas de synchronisation entre appareils : un export/import JSON sert de sauvegarde et de transfert.
- Sur iPhone, le stockage d'un site non installé peut être effacé par le système ; installer l'application et exporter régulièrement.
- Prototype autonome : la cible long terme reste React + API Python + PostgreSQL.

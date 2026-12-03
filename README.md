# Horologium

Atelier horloger personnel, pensé pour le téléphone : fiches de montres et de mouvements avec sources et niveaux de confiance, restaurations (étapes, pièces, temps, photos), finances simples.

**Version 2 (phase 1, hors ligne).** Application web installable (PWA). Toutes les données, photos comprises, restent dans le stockage local du navigateur (IndexedDB) du téléphone : rien n'est envoyé sur un serveur. Sauvegarde et restauration par fichier JSON depuis l'onglet Plus.

## Identifier (v2.1)
Dossiers d'identification depuis l'accueil, l'onglet Plus ou une fiche de montre : photos par zone (cadran, fond, mouvement…), indices recopiés à la main, photos utiles suggérées, propositions à retenir, corriger ou rejeter. Une proposition retenue devient une attestation sur la fiche (source, date, confiance) ; « Confirmé » exige une vérification nommée.

Analyse IA sans clé ni serveur : l'application partage les photos et une consigne vers l'appli Claude (partage du téléphone), puis on recolle la réponse JSON. La réponse brute est conservée ; une proposition de Claude arrive au plus « probable ».

## Référentiel calibres et modèles (v2.2)
Base de référence en lecture seule, dans l'onglet Montres, organisée autour des montres : chaque fiche montre contient la fiche de son mouvement, ou dit qu'aucune source ne le nomme. 222 calibres, 110 modèles ou références de montre et 166 liens (calibre dérivé de, variante de, remplace, copie de ; modèle équipé de tel calibre, avec la période). Chaque valeur garde sa source (article et révision), un extrait et un niveau de confiance (« probable » ou « supposé » ; « confirmé » reste réservé à une vérification nommée). Une fiche personnelle dont le calibre correspond renvoie vers la fiche de référence.

- Fiche calibre (v2.7), présentation inspirée des fiches de calibremovements.com (ergonomie seulement, aucun texte, image ni donnée repris) : en-tête fabricant + numéro + ligne de synthèse, sélecteur quand la montre a eu plusieurs mouvements, tuiles des caractéristiques chiffrées (case « non sourcé » quand aucune source ne donne la valeur ; conversions Hz et lignes signalées comme calcul), photos de référence, fonctions, lignée (dérivé de / dérivés), documents, références numérotées avec appels [n] et point de confiance sur chaque valeur. Vue éclatée en 3D (schéma générique marqué « illustratif », en CSS 3D sans bibliothèque : orbite au doigt, éclaté réglable, retournement côté cadran) et séquence de démontage / montage pas à pas. Quand le fabricant publie une notice, les étapes en sont relevées (`outils/referentiel/demontages.py`, vérifiable contre le PDF avec `--verifier`) : pièces et vis dans l'ordre des listes « par ordre d'assemblage », numéro de position et page ; le démontage est présenté comme l'ordre inverse, déduit. Pour ces calibres, la vue 3D dessine une pièce par étape de la notice (forme choisie d'après le nom imprimé, place schématique), et met en évidence la pièce à retirer ou à poser. Relevé automatique (`outils/referentiel/notices.py`, puis `demontages.py --verifier` qui relit chaque PDF avec un second outil) : 18 calibres ETA et Valjoux, 998 étapes ; le relevé fait à la main pour l'ETA 2824-2 sert de contrôle croisé. Non relevés : les notices qui ne donnent l'ordre que sur les dessins (ETA 6497, 6498-1, 7750, 7001, 2895-2, Sellita), les guides Seiko (ordre imprimé seulement sur les vues éclatées, lecture automatique pas assez sûre), Miyota (liste alphabétique), et trois notices ETA illisibles par le programme (2896, 2897, A07.161). Bibliothèque des calibres en tableau triable (filtre par remontage) et écran « Comparer deux calibres ».
- Données : `referentiel.json` (332 Ko, environ 39 Ko compressé), mis en cache pour l'usage hors ligne.
- Sources : articles de Wikipédia en anglais (CC BY-SA 4.0) et Wikidata (CC0) pour les identifiants, les fiches des marques (pays, fondation, siège, groupe, site), des familles de modèles supplémentaires et deux calibres Miyota. Le fichier `referentiel.json` est donc diffusé sous CC BY-SA 4.0, avec la liste des articles et révisions utilisés (écran « Sources et licence »).
- Sources écartées faute de droit de réutilisation : Ranfft, Watch-Wiki, WatchBase.
- Photos (v2.3) : photos des modèles et des mouvements choisies sur Wikimedia Commons, sous licence libre seulement (domaine public, CC0, CC BY, CC BY-SA). Les images ne sont pas copiées dans le dépôt : l'application affiche une vignette de 500 px hébergée par Wikimedia, que le service worker garde en cache après le premier affichage. Sous chaque photo : auteur, licence, lien vers la page Commons et origine du choix (image de l'article Wikipédia du modèle, image Wikidata, image d'article légendée avec le calibre, ou fichier de Commons dont le titre nomme la marque et le modèle, la référence ou le calibre ; les copies « homage » sont écartées). Recherche : `python3 outils/referentiel/photos.py CACHE` (écrit `outils/referentiel/photos.json`, relu à chaque construction).
- Reconstruire : `python3 outils/referentiel/telecharger.py CACHE` puis `python3 outils/referentiel/construire.py CACHE`. Les tableaux (ETA, Seiko, Vostok, Daytona, Submariner) sont lus par le programme ; les relevés faits à la main (`outils/referentiel/releves.py`) portent un extrait mot pour mot, et la construction échoue si l'extrait ne figure pas dans la révision téléchargée.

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

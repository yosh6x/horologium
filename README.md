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

## Lots de montres Leboncoin (v2.32)
Page « Lots de montres (Leboncoin) » dans l'onglet Plus, section Brocante.
- Leboncoin n'a pas d'API publique ; son robots.txt interdit aux robots les pages /recherche et la cour d'appel de Paris (2 février 2021) a sanctionné l'extraction de ses annonces. Une page web ne peut pas non plus lire un autre site (CORS). Horologium ne lit donc jamais Leboncoin : un bouton ouvre la recherche (« lot de montres anciennes » par défaut, modifiable) dans l'appli ou le navigateur.
- Nouveau lot : on choisit les captures d'écran de l'annonce (photos du lot, titre, prix, description), sans formulaire. L'appli installée accepte aussi le partage d'une annonce ou de captures depuis Leboncoin ou la galerie (`share_target` du manifeste, reçu par `sw.js` puis repris par la page). Lien, titre, prix et description restent modifiables.
- Analyse par Gemini (même clé gratuite que Identifier ; repli par l'appli Claude) : nombre de montres, et pour chacune image et position, texte lu, marque, modèle, calibre, type de mouvement, état visible, intérêt (pépite, bonne pour apprendre, courante, à éviter), probabilité plafonnée à 85 % (95 % si le nom est lisible). Verdict du lot, points forts et faibles, questions à poser au vendeur, photos à demander. Consigne `lot-1`, réponse brute gardée.
- Croisement : chaque montre est rattachée à un repère des pages Brocante (liste prioritaire, années 50-60, pistes, anciens et classements avec prix, montres à éviter) et au référentiel (fiche modèle, fiche mouvement). Gemini ne donne aucun prix : seuls les prix relevés des pages Brocante sont affichés, avec source, type, devise et date.
- « Identifier cette montre » ouvre un dossier Identifier avec les images où elle apparaît. Collection IndexedDB `lots` (base en version 5), incluse dans l'export.

## Timegrapher (v2.10)
Espace accessible depuis l'onglet Plus, l'accueil (dernières mesures), la fiche d'une montre et le dossier d'une restauration. Saisie manuelle des relevés d'un timegrapher externe ; aucune connexion à un appareil n'est simulée.
- Session de mesure (collection `mesures`, code T-0001) : montre, restauration facultative, moment (avant, pendant, après intervention, contrôle), date et heure, appareil (marque, modèle, référence), angle de levée avec son origine et sa source, fréquence (A/h, détectée ou réglée), durée de mesure, remontage, température, autres conditions. Les conditions sont modifiables, chaque modification est gardée dans l'historique de la session.
- Relevés bruts par position (cadran haut et bas, couronne en haut, en bas, à gauche, à droite, autre) : marche (s/j), amplitude (°), erreur de repère (ms), fréquence affichée, durée, heure, qualité de lecture, note. Plusieurs relevés par position possibles. Un relevé ne se modifie jamais : il s'annule avec un motif et reste visible, barré.
- Calculs refaits à l'affichage, jamais enregistrés : moyennes par position, marche moyenne, écart entre positions, amplitude à plat et verticale, erreur de repère maximale. Un relevé « tracé illisible » est affiché mais exclu des calculs.
- Paramètres signalés : angle de levée absent ou d'origine non vérifiée, fréquence absente ou différente de celle du référentiel pour le calibre de la montre (avec sa source), appareil, durée, remontage ou température inconnus, valeurs impossibles, une seule position mesurée.
- Comparaison de deux sessions : tableau des conditions avec les différences surlignées, écarts par position pour la marche, l'amplitude et l'erreur de repère ; amplitudes marquées « non comparable » si l'angle de levée diffère ou manque.
- Graphiques SVG : relevés bruts par position avec la moyenne, évolution d'une montre au fil des sessions.

- Mesure au micro du téléphone (v2.11, expérimental, `outils/micro.js`), depuis une session : le téléphone écoute 10 à 60 s, repère le début de chaque battement et ajuste `instant(k) = a + b·k + c·(k mod 2)`. Marche = (T0 / b − 1) × 86 400 s/j avec T0 = 3600 / alternances par heure ; erreur de repère = |c|. Fréquence choisie ou reconnue parmi 18 000, 19 800, 21 600, 25 200, 28 800 et 36 000 A/h. Pas d'amplitude. Le relevé garde les instants bruts, l'incertitude statistique, le nombre de battements retenus, la dispersion et le rapport signal/bruit ; une lecture jugée insuffisante (seuils internes, pas une norme) n'est pas proposée à l'enregistrement. La marche inclut l'écart inconnu de l'horloge audio du téléphone. Vérifié sur des tic-tac de synthèse à marche connue (−30 à +60 s/j, 18 000 à 36 000 A/h), y compris à travers la chaîne micro du navigateur.

## Académie (v2.14)
Espace accessible depuis l'onglet Plus. L'accueil montre les parcours, chacun avec une jauge de progression (questions dont la dernière réponse est juste, sur le total du parcours) et le nombre de leçons évaluées par niveau ; un parcours ouvre ses leçons et évaluations classées par niveau. Parcours 1, bases du mouvement mécanique : treize leçons, 92 questions au total.
- Débutant : les cinq organes d'un mouvement ; rouage, minuterie et remontoir ; remontage automatique ; rubis ; antichoc.
- Intermédiaire : échappement à ancre et balancier-spiral ; ETA 2824-2, fiche et ordre de montage de la notice ; lire un timegrapher ; ressort moteur et barillet ; précision (positions, température, magnétisme, chronomètre COSC).
- Expert : température (compensation et alliages) ; chronographe et notice du Valjoux 7753 ; erreurs de position, équilibrage et tourbillon.
- Contenu dans `outils/academie/lecons.py` et `lecons_suite.py` ; `construire.py CACHE` vérifie chaque extrait mot pour mot avant de produire `academie.json`.
- Chaque paragraphe de leçon et chaque corrigé affiche ses sources : extrait mot pour mot d'un article de Wikipédia en anglais à une révision précise (CC BY-SA 4.0), valeur du référentiel avec sa source, groupe et pages de la notice ETA, ou règle de calcul de l'application. Une section d'article signalée sans source donne « supposé ».
- Chaque paragraphe a un « Pourquoi ? » et un « Comment ? », sourcés eux aussi ; un raisonnement tiré des sources est marqué « Déduit ».
- Pendant l'évaluation, une question qui s'appuie sur un document propose de l'ouvrir : notice ETA en PDF à la bonne page (réseau nécessaire) ou fiche du calibre dans l'appli.
- Questions à choix, à remettre dans l'ordre (ordre de montage relu dans la notice ETA du 2824-2, vis omises) et numériques (conversions de fréquence, lignes, marche moyenne). Indices progressifs, correction détaillée après chaque réponse, score, durée, nombre d'indices.
- Progression dans la collection `academie` (base IndexedDB v4, comprise dans l'export) : une tentative par document, réponses brutes conservées. Taux de réussite, temps moyen et « à revoir » recalculés à l'affichage ; la révision rapide reprend jusqu'à 10 questions dont la dernière réponse est fausse.
- Seuils chiffrés enseignés seulement avec leur source et leur contexte (critères COSC de certification d'un mouvement neuf, test ISO 1413 décrit par Wikipédia). Non enseigné faute de source vérifiée : seuils « bon / mauvais » d'amplitude ou d'erreur de repère. Le démontage est présenté comme l'inverse du montage de la notice, déduction signalée.
- Contenu : `outils/academie/lecons.py`. Construire : `python3 outils/academie/construire.py CACHE` (télécharge les révisions citées, refuse de produire `outils/academie/academie.json` si un extrait n'est pas retrouvé), puis `python3 outils/build.py`.

## Brocante (v2.15)
Deux pages dans l'onglet Plus, section « Brocante », utilisables hors ligne (contenu intégré à `index.html`).
- **À chercher pour débuter** : cinq pistes de montres pour une première restauration (ETA/Unitas 6497-6498, montres de poche américaines, montres suisses courantes à remontage manuel, Seiko 7S26, Vostok à remontage manuel), ce qui compte, ce qu'il vaut mieux laisser, et six points à vérifier sur place. Chaque conseil cite mot pour mot un message de forum (auteur, date, lien ; marqué « supposé ») ou un article de Wikipédia à une révision précise. Chaque piste renvoie aux fiches de calibres, aux notices relevées et aux leçons de l'Académie quand elles existent, et dit quand rien n'est documenté. Contenu : `outils/brocante/chercher.json`.
- **Liste prioritaire** (v2.16), en tête de la même page : six montres précises avec leur calibre (montre à Seagull ST36 type Parnis, Hamilton H696190, Molnija 3602, Seiko 5 SNK381, Seiko SKX007, Vostok Amphibia), classées par l'application selon des règles affichées (nombre de sources qui conseillent le mouvement pour apprendre, remontage manuel sans date, documentation dans l'appli, prix le plus bas). Chaque montre affiche ses prix cités ou demandés avec date et source, et ses citations.
- Photos de la liste (v2.17) : quatre photos de Wikimedia Commons sous licence libre (CC0, CC BY-SA 4.0), vignettes de 500 px copiées dans `photos/brocante/` et mises en cache à l'installation pour l'usage hors ligne ; auteur, licence et lien sous chaque photo. Aucune photo libre trouvée pour la Parnis et la Hamilton H696190 : la fiche le dit.
- Reconnaissance (v2.18) : photo du dos quand une photo libre existe (Molnija, Vostok Amphibia ; le fond transparent de la SNK381 est sur sa photo) et deux à trois repères par montre, chacun avec sa citation (Wikipédia, Monochrome, Fifth Wrist, WatchScanning, Pocket Watch Database, annonce Pinkoi) ou marqué « Déduit ». Aucune photo libre du dos de la SKX007.
- Google Images (v2.20) : chaque montre et chaque piste a deux boutons « Photos sur Google Images » et « Photos du dos » qui ouvrent la recherche d'images du modèle (réseau nécessaire). Aucune image protégée n'est copiée dans le dépôt public.
- **Modèles recherchés et prix** : trois classements publiés, chacun avec sa méthode (WatchPatrol : nombre d'annonces ; Chrono24 via Hypebeast : achats aux États-Unis en 2025, hausse de la demande en 2025), et neuf modèles anciens qu'on peut croiser en brocante. Chaque prix porte son type (prix demandé, estimation d'enchères, fourchette d'article), sa devise (pas de conversion), sa date, son nombre d'annonces et sa source. Aucun prix réellement vendu n'a pu être relevé : c'est dit en tête de page, et un modèle sans prix relevé affiche « non relevé ». Contenu : `outils/brocante/recherches.py` produit `recherches.json`.
- Relevé du 2026-12-04. Les prix changent : refaire le relevé avant de s'en servir pour acheter ou vendre.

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

### Mes photos (v2.21)

Chaque montre des pages Brocante a un bouton « Ajouter ma photo ». On enregistre une image trouvée sur Google Images (appui long, « Enregistrer l'image »), puis on la choisit dans l'application. Elle est gardée dans le stockage local du téléphone, comme les photos de l'atelier, elle s'affiche hors ligne et part dans l'export de sauvegarde. Rien n'est copié dans ce dépôt ni publié sur le site, parce que ces images ont des droits d'auteur et que le dépôt est public.

Depuis la v2.22, mes photos s'affichent comme les photos libres : en grand, en haut de la fiche (cadran), et à la place du dos pour une photo du dos.

Depuis la v2.23, toutes les photos d'une fiche (cadran, dos, mes photos) sont dans un carrousel qu'on fait défiler du doigt, avec un compteur « 1 / 3 ».

### LIP et montres des années 50-60 (v2.24)

Nouvelle section de « À chercher pour débuter » : LIP mécaniques (R25/R23, Himalaya), LIP T18, LIP électriques à reconnaître pour les laisser, et règles de tri pour les montres suisses génériques. Premiers prix réellement vendus (résultats d'enchères de LIP Himalaya repris par Collector Square), avec la date de vente et l'estimation.

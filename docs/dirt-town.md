[← Catalogue AMP](../README.md#catalogue)

# Dirt Town

[![Bannière officielle de Dirt Town](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5275590/d94a07a1f6798bd0dfda188926617b9156889f25/header.jpg)](https://store.steampowered.com/app/5275590/Dirt_Town/)

Dans **Create Instance**, cherche **Tonton** et choisis le modèle adapté à ton usage. Désactive le démarrage automatique pendant la préparation de l’instance.

## Quel modèle choisir ?

| Besoin | Modèle | Système | Ports par défaut |
| --- | --- | --- | --- |
| Se relayer via un site avec cinq versions de la partie | [Relais Valley](#relais-valley) | Linux x86-64 | TCP 47853 |
| Faire tourner la simulation sur le serveur sans joueur connecté | [dtserver](#windows) | Windows x64 | UDP 27015 et 27016 |

**Statut expérimental au 28 décembre 2026.** La [fiche Steam de Dirt Town](https://store.steampowered.com/app/5275590/Dirt_Town/) présente la coopération en ligne. Aucun serveur autonome officiel n’a été identifié. Le démarrage sous AMP et la reprise en jeu restent à valider.

## Relais Valley

**[Modèle AMP](../valleyrelay.kvp)** · [Code du site et de l’API](../valleyrelay/) · Linux x86-64 · TCP 47853

Le site conserve une partie Valley commune. Un seul hôte réserve la partie, la joue sur son PC et publie la sauvegarde et sa vue de dessus à la fin. Les autres le rejoignent via Steam. La simulation s’arrête quand l’hôte quitte. Les mods et le profil du joueur restent sur le PC. Pour éviter les conflits, utiliser uniquement le Relais pour partager cette sauvegarde.

### Installer une instance séparée

En local, extraire le catalogue dans le dossier `LOCAL-Casimodo-main` du répertoire `Plugins/ADSModule/DeploymentTemplates` d’ADS. Si une ancienne version est déjà installée, sauvegarder ce dossier hors de `DeploymentTemplates`, puis le remplacer par le contenu de la nouvelle archive pour éliminer les modèles obsolètes. Conserver les dossiers de données des instances. Dans **Configuration Repositories**, ajouter `LOCAL/Casimodo:main` puis actualiser le catalogue. Voir le [guide des modèles locaux de CubeCoders](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module#adding-custom-templates-to-amp). L’accès SFTP à une instance de jeu seule ne donne pas forcément accès au dossier d’ADS.

1. Une fois le modèle ajouté à ADS, créer **[Tonton] Dirt Town - Relais Valley (Linux)**, démarrage automatique désactivé. Choisir le port TCP, par défaut **47853**. Prévoir une version maintenue de Node.js (22 ou 24 recommandé) disponible dans `/usr/bin/node`. Le modèle demande le paquet `nodejs` en conteneur Debian. Vérifier la version fournie par l’hôte. Aucun paquet npm requis.
2. À partir de la révision 2 du modèle, cliquer sur **Update** dans l’instance. AMP télécharge les quatre fichiers de la [version du site épinglée](https://github.com/Casimodo/amp_repo/tree/2d1352bda703d338c41a84a0bcab5544afe960e4/valleyrelay) depuis `raw.githubusercontent.com`. Attendre la fin des quatre étapes. **Fetch Latest** actualise le catalogue d’ADS. **Update** installe le site dans l’instance.
3. Cliquer sur **Play**. La console doit afficher `Relais Valley prêt`. Le service démarre par défaut en HTTP sur `127.0.0.1` et crée `data/` à côté de `server.mjs`. Une seule instance doit utiliser ce dossier. Pour arrêter, envoyer `stop` dans la console AMP.
4. Choisir une des configurations HTTPS ci-dessous et redémarrer. Réserver un nom de domaine ou sous-domaine à ce site. Les chemins commencent à la racine `/`.
5. Ouvrir `data/access.json` en privé dans AMP. Saisir la clé `admin` sur le site pour gérer les invitations, le premier import, le déblocage et les restaurations. Garder cette clé pour soi.

### Si Node affiche « Cannot find module '/AMP/valleyrelay/server.mjs' »

Node a démarré mais ne trouve pas le fichier de lancement. Arrêter l’application et ouvrir **File Manager**. Sur la révision 2, essayer **Update**. Si les étapes du Relais sont absentes (ancien modèle) ou si le serveur ne peut pas accéder à GitHub, déposer les quatre fichiers ci-dessous via **File Manager** ou le [SFTP AMP](https://discourse.cubecoders.com/t/how-do-i-connect-to-amp-via-sftp-to-move-files-around/1823).

Dans le conteneur, le dossier attendu est `/AMP/valleyrelay/`. Si AMP ouvre directement le dossier de l’application, déposer les fichiers à ce niveau. Si le gestionnaire affiche le dossier `valleyrelay` de l’instance, l’ouvrir une seule fois.

```text
valleyrelay/
├── server.mjs
├── index.html
├── site.css
└── site.js
```

Téléchargements directs pour une installation manuelle — [server.mjs](https://raw.githubusercontent.com/Casimodo/amp_repo/2d1352bda703d338c41a84a0bcab5544afe960e4/valleyrelay/server.mjs), [index.html](https://raw.githubusercontent.com/Casimodo/amp_repo/2d1352bda703d338c41a84a0bcab5544afe960e4/valleyrelay/index.html), [site.css](https://raw.githubusercontent.com/Casimodo/amp_repo/2d1352bda703d338c41a84a0bcab5544afe960e4/valleyrelay/site.css) et [site.js](https://raw.githubusercontent.com/Casimodo/amp_repo/2d1352bda703d338c41a84a0bcab5544afe960e4/valleyrelay/site.js).

Si les fichiers sont dans un sous-dossier supplémentaire, copier uniquement ces quatre fichiers au niveau attendu. Vérifier la casse des noms, notamment `server.mjs`, et l’absence d’extension `.txt`. Préserver le dossier `data/` existant. Cliquer sur **Play** et vérifier le message `Relais Valley prêt`.

### Inviter ses amis

Depuis la salle, cliquer sur **Copier le lien d’invitation** et l’envoyer en privé. Le lien ressemble à `https://jeu.exemple.fr:47853/#key=…`. Il ouvre directement la salle avec les droits de joueur. Le site retire la clé de la barre d’adresse. Un pseudo est demandé au premier hébergement et mémorisé sur le navigateur. Après déconnexion, rouvrir le lien d’origine.

Toute personne ayant ce lien peut lire les cinq versions et réserver la partie si elle est libre. Les pseudos sont déclaratifs. Si le lien a été diffusé par erreur, arrêter le service et remplacer uniquement `players` dans `data/access.json` par une nouvelle clé aléatoire privée (par exemple 64 caractères hexadécimaux générés par un gestionnaire de mots de passe). Redémarrer puis copier un nouveau lien. L’ancien lien et les anciennes clés joueur cessent alors de fonctionner.

### Donner accès au site

- **HTTPS direct** — Déposer la chaîne de certificats dans `data/cert.pem` et la clé privée dans `data/key.pem`, lisibles uniquement par le compte de service. Après redémarrage, utiliser `https://jeu.exemple.fr:47853/` en adaptant domaine et port. Le service écoute alors sur toutes les interfaces IPv4. Redémarrer après renouvellement du certificat.
- **Proxy HTTPS** — Si le proxy s’exécute sur la même machine et dans le même espace réseau, garder l’écoute par défaut sur `127.0.0.1`. Sinon, limiter d’abord le port du service au réseau privé du proxy, puis créer le fichier vide `data/proxy.enabled` pour écouter en HTTP sur toutes les interfaces. Ne pas exposer ce port HTTP sur Internet. Transmettre les chemins, les en-têtes et les méthodes GET, PUT et POST. Autoriser des envois jusqu’à 520 Mio et un délai suffisant pour les connexions lentes.

### Jouer entre amis

1. **Premier import** — Jeu fermé, conserver une sauvegarde indépendante. Se connecter avec la clé administrateur, cliquer sur **Prendre la main**, sélectionner ensemble le fichier `.save` et le `.jpg` du même emplacement avec Ctrl + clic, puis **Publier et libérer**. Contrôler que la v1 apparaît et la télécharger pour tester.
2. **Début de session** — L’hôte clique sur **Prendre la main**. Dans Chrome ou Edge sur PC, **Installer sur ce PC** permet de choisir le dossier `%APPDATA%\Dirt Town\<compte>\saves`. Le site cherche un emplacement libre pour les deux fichiers. Sinon, choisir **Télécharger le ZIP**, extraire les fichiers et les copier dans ce dossier avec un même nom de base libre, par exemple `valley.4.save` et `valley.4.jpg`. Ne pas écraser une partie existante.
3. **En jeu** — Lancer Dirt Town depuis Steam, charger la partie et héberger. Dans le site, coller l’invitation du jeu dans **Lien pour me rejoindre** et cliquer sur **Partager le lien**. Les joueurs voient **Rejoindre la partie** et **Copier le lien** après actualisation ou sous 15 secondes sur une page visible. Si besoin, coller le lien Steam dans le menu de connexion de Dirt Town. Garder la page ouverte pour retrouver **Relire la copie installée**.
4. **Fin de session** — Sauvegarder et fermer le jeu. Cliquer sur **Relire la copie installée** pour récupérer les deux fichiers ou sélectionner manuellement la sauvegarde et son JPG. Contrôler le nom, l’heure et la vue de dessus puis **Publier et libérer**. Attendre la confirmation. Si rien n’a changé, choisir **Libérer sans publier**. La fermeture du navigateur ne publie rien.
5. **Incident** — En cas d’échec, garder le fichier local et actualiser la salle avant de réessayer. La réservation survit à un redémarrage du service. Revenir avec le même navigateur et le même profil. Si l’hôte a perdu sa session, l’administrateur peut la débloquer après avoir vérifié que personne ne joue encore. L’ancienne session ne pourra plus publier.

Seul l’hôte peut modifier ou retirer le lien de la partie. Les invitations Steam de type `steam://joinlobby/5275590/…` et les URL HTTPS sont acceptées. Pour un lien externe, vérifier le domaine affiché avant de l’ouvrir. Le lien disparaît à la publication, à la libération ou au déblocage de la réservation. Il ne figure jamais dans l’historique des sauvegardes.

### Conservation et limites

Les cinq dernières versions incluent la version courante. Chaque version conserve son aperçu JPG (8 Mio maximum, dimensions maximales de 4096 × 4096). Cliquer sur la miniature pour agrandir la carte. Les anciennes sauvegardes sans image restent accessibles en `.save`. Si le jeu n’a produit aucun JPG, cocher **Cette sauvegarde n’a pas d’aperçu** pour publier sans image.

Sur une partie libre, **Restaurer** reprend la sauvegarde et son aperçu dans une nouvelle version et applique la même limite. Les fichiers identiques sont dédupliqués. Prévoir l’espace pour cinq sauvegardes et un transfert temporaire. Conserver une sauvegarde AMP indépendante de tout `data/`, instance arrêtée. **Update** réinstalle la version référencée par le modèle et remplace les quatre fichiers de l’application, y compris les personnalisations locales éventuelles. Le dossier `data/` est conservé.

L’API contrôle la taille (1 Kio à 512 Mio), l’empreinte SHA-256, l’en-tête Valley observé sur Dirt Town 0.2.0 (format 41) et la progression du compteur de simulation. Une mise à jour du jeu peut imposer d’adapter le lecteur. Ces contrôles ne prouvent ni que la partie est jouable ni qu’une autre carte Valley plus avancée appartient au même monde. Vérifier le fichier avant de publier.

Les tests locaux avec `node --test valleyrelay/test.mjs` couvrent notamment les réservations concurrentes, la rotation, les conflits, la reprise et la restauration. Le site et les transferts ont été testés dans Chrome sur des données fictives. L’installation directe dans le dossier du jeu et l’utilisation sur une instance AMP Linux réelle restent à valider.

## Windows

**[Modèle AMP · dtserver](../dirttownserver.kvp)** · Windows x64 · UDP 27015 et 27016

Ce modèle pilote une installation préparée manuellement de [dtserver](https://github.com/EvanTrow/dirt-town-server). Il ne distribue ni le jeu ni les DLL. Prévoir une copie du jeu acquise sur Steam, un environnement graphique compatible avec le mode hors écran du projet et les composants de la version choisie.

1. Dans `dirttownserver/` de l’instance, préparer une **copie séparée** du jeu en suivant le [guide du projet](https://github.com/EvanTrow/dirt-town-server/blob/HEAD/docs/runbook.md). Conserver le dossier Steam original intact. Il faut notamment `dirttown.exe`, `data.pack`, `shaders/`, la DLL serveur de dtserver et les DLL GameNetworkingSockets spécifiques au projet.
2. Copier [l’exemple de configuration](https://github.com/EvanTrow/dirt-town-server/blob/HEAD/deploy/dtserver.toml.example) de la version installée dans `dirttownserver/dtserver.toml`. Renseigner `public_ip`, le `build_id` réel du jeu dans `[steam]` et le site voulu dans `[host]`. Conserver les données de l’instance dans `serverdata`.
3. Dans la section `[server]` existante, ajuster ces quatre lignes. Faire correspondre les deux ports UDP à ceux attribués par AMP et autoriser uniquement les ports de jeu nécessaires. Le port d’administration TCP est désactivé.

```toml
game_port = 27015
info_port = 27016
control_port = 0
stdin_console = true
```

4. Démarrer puis consulter `dirttownserver/dtserver.log`. Vérifier le chargement de GNS, la présence de l’identifiant serveur et le message `console: reading commands from stdin`. Tester `status` puis `stop` depuis la console AMP sur une partie jetable. **Si la console ne répond pas, suspendre les essais sur des données réelles.** Un arrêt forcé risque de perdre la progression.
5. Installer **dtclient** de même version chez chaque joueur et utiliser la même version du jeu. Rejoindre avec **F7** et l’adresse du serveur. Vérifier que la sauvegarde se recharge après un arrêt propre.

Pour mettre à jour, arrêter proprement, sauvegarder `serverdata/` et `dtserver.toml`, puis mettre à niveau manuellement le jeu, dtserver et les clients compatibles. Éviter qu’un second gestionnaire lance le même serveur en parallèle.

[Retour au catalogue](../README.md#catalogue)

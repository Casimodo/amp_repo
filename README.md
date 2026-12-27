# Modèles de serveurs pour CubeCoders AMP

Ce dépôt privé ajoute des modèles au module **Generic** d’AMP. Il complète le catalogue de CubeCoders pour les jeux et services qui nécessitent une configuration particulière. Les modèles se trouvent à la racine, avec le manifeste de la source.

## Choisir un modèle Dirt Town

| Besoin | Modèle | Système | Ports par défaut |
| --- | --- | --- | --- |
| Retrouver la même sauvegarde Valley entre amis, même quand le premier hôte est absent | [Dedicated Host](dirttownhost.kvp) | Linux x86-64 | TCP 47852 |
| Faire tourner la simulation sur le serveur sans joueur connecté | [dtserver](dirttownserver.kvp) | Windows x64 | UDP 27015 et 27016 |

**Statut expérimental au 27 décembre 2026.** Les deux solutions sont communautaires et utilisent des clients différents. La [fiche Steam de Dirt Town](https://store.steampowered.com/app/5275590/Dirt_Town/) présente la coopération en ligne. Aucun serveur autonome officiel n’a été identifié. Les contrôles de configuration ont été testés sur des fichiers factices. Le démarrage sous AMP, la connexion et la reprise d’une sauvegarde restent à valider avec le jeu.

## Ajouter la source privée à AMP

La méthode [LOCAL de CubeCoders](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module#adding-custom-templates-to-amp) permet à ADS, le contrôleur d’AMP, de lire les modèles sans identifiants GitHub. Garder la source officielle en place.

1. Depuis un poste ayant accès au dépôt, [télécharger la branche main](https://github.com/Casimodo/amp_repo/archive/refs/heads/main.zip) ou produire l’archive de déploiement avec la commande ci-dessous.
2. Dans les fichiers de l’instance **ADS** (souvent `__VDS__ADS01`), créer `Plugins/ADSModule/DeploymentTemplates/LOCAL-Casimodo-main/`. Y extraire les fichiers du modèle. Vérifier que `manifest.json` et les `.kvp` sont directement dans ce dossier. Le ZIP de GitHub peut contenir un dossier parent `amp_repo-main`.
3. Dans **ADS → Configuration → Instance Deployment → Configuration Repositories**, cliquer sur **Add**, saisir `LOCAL/Casimodo:main`, puis cliquer sur **Fetch** ou **Fetch Latest**.
4. Actualiser le navigateur. Dans **Create Instance**, rechercher **Dirt Town** ou **Casimodo**. Choisir le modèle adapté au système de la machine cible. Désactiver le démarrage automatique pendant la préparation.

À la racine du dépôt, cette commande produit une archive des fichiers AMP à partir du dernier commit local.

```sh
git archive --format=zip --output=LOCAL-Casimodo-main.zip HEAD
```

### Récupérer les mises à jour

**Avec l’archive**, remplacer les fichiers du dossier LOCAL par la nouvelle version, retirer les modèles abandonnés et refaire **Fetch**. Ce bouton relit le dossier local. Il ne télécharge pas les changements de GitHub pour cette source.

**Avec Git sur le contrôleur**, on peut aussi cloner la branche directement dans le dossier LOCAL initialement absent. Utiliser un compte ayant accès aux fichiers d’ADS et une [clé de déploiement GitHub en lecture seule](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys#deploy-keys) dédiée au dépôt. Depuis `Plugins/ADSModule/DeploymentTemplates/`, exécuter la première commande une fois, puis la seconde à chaque mise à jour avant **Fetch**.

```sh
git clone --branch main --single-branch git@github.com:Casimodo/amp_repo.git LOCAL-Casimodo-main
git -C LOCAL-Casimodo-main pull --ff-only
```

Le nom GitHub direct est `Casimodo/amp_repo:main`. Son utilisation en privé dépend de l’accès Git non interactif du compte qui exécute ADS. Elle n’a pas été vérifiée ici. Ne jamais coller de jeton dans le nom de la source. Pour une instance existante, sauvegarder ses données, l’arrêter et vérifier la configuration de l’instance après actualisation du modèle.

## Linux · Dedicated Host pour Valley

Le [coordinateur de Jeferson Henrique](https://github.com/jeferson-henrique/dirt-town-dedicated-host) garde la sauvegarde et organise la relève entre les joueurs. Le premier joueur connecté lance la session Steam sur son PC. Quand la salle est vide, la simulation s’arrête.

1. Prévoir Linux x86-64 avec glibc, OpenSSL, Bash, wget, certificats CA et GNU coreutils. Réserver **47852/TCP** dans AMP. Pour une partie par Internet, acheminer ce port vers la machine et vérifier qu’elle dispose d’une IPv4 publique accessible.
2. Lancer **Update** dans l’instance pour installer le [binaire Linux 0.6.9](https://github.com/jeferson-henrique/dirt-town-dedicated-host/releases/tag/v0.6.9). L’installateur vérifie le SHA-256 avant la première installation et conserve un exécutable déjà installé. Le coordinateur peut ensuite se mettre à jour lui-même. Vérifier son redémarrage après une mise à jour.
3. Renseigner **Dirt Town → Réseau → IPv4 publique** sans port et déposer **une copie** de la sauvegarde Valley dans `dirttownhost/valley.save`. Les chemins sont relatifs au dossier de l’instance.
4. Démarrer, puis chercher l’invitation dans `dirttownhost/home/.local/share/dirt-town-dedicated-host/convite-amigos.txt`. Si elle manque, vérifier le journal et le dossier `~/.local/share/dirt-town-dedicated-host/` du compte de service. Partager l’invitation en privé.
5. Chaque joueur installe **Connect** sous Windows depuis les [versions du projet](https://github.com/jeferson-henrique/dirt-town-dedicated-host/releases). Vérifier que Connect prend en charge la version Steam installée avant de confier une vraie sauvegarde au coordinateur.

Sauvegarder tout `dirttownhost/`, y compris `home/`, une fois la salle vide et l’instance arrêtée. Un simple état « Running » dans AMP indique que le processus a démarré. Vérifier l’invitation et tester une reconnexion.

## Windows · dtserver en continu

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

## Ajouter et maintenir un modèle

1. Vérifier la documentation de l’application et le [catalogue CubeCoders](https://github.com/CubeCoders/AMPTemplates). Identifier l’exécutable serveur, les systèmes pris en charge, les ports, la commande d’arrêt et les données persistantes.
2. Suivre le [guide Generic](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module). Placer à la racine un `.kvp` et ses manifestes JSON avec un nom court en minuscules. Générer un nouvel UUID pour `Meta.AppConfigId` et le conserver au fil des versions. Incrémenter `Meta.ConfigVersion` à chaque évolution du modèle.
3. Autoriser chaque fichier explicitement dans `.gitignore`. Compléter le tableau, les prérequis, la procédure et le statut des tests dans ce README. Vérifier les liens et les empreintes des téléchargements.
4. Exécuter `node validate.mjs` avec Node.js 20 ou plus récent. Le contrôle vérifie la liste de fichiers, les JSON, les identifiants, les références et les ports principaux. Il ne détecte pas les secrets à l’intérieur des fichiers autorisés.
5. Tester sur une instance isolée avant publication. Vérifier installation, démarrage, connexion, arrêt propre, restauration et mise à jour. Relire `git diff --cached` avant chaque commit.

Les clés, jetons, invitations, journaux, sauvegardes, binaires, réglages locaux et outils personnels restent hors du dépôt. Ne pas utiliser `git add -f` pour contourner la liste de publication.

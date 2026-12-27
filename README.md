# Modèles de serveurs pour CubeCoders AMP

Cette collection communautaire complète le catalogue de [CubeCoders AMP](https://github.com/CubeCoders/AMPTemplates). Elle propose deux façons d’héberger **Dirt Town** avec le module **Generic**, selon que tu veux partager une sauvegarde ou laisser tourner la simulation en continu.

**[🎥 Suivre tontonCasi sur Twitch](https://www.twitch.tv/tontoncasi) · [💬 Rejoindre mon Discord](https://discord.com/invite/qPSwbHNMRd)**

Passe me voir en live sur Twitch ! Sur Discord, viens partager ta configuration, raconter tes parties ou proposer le prochain jeu à ajouter au catalogue.

## Ajouter la source dans AMP

1. Dans le contrôleur **ADS**, ouvre **Configuration → Instance Deployment → Configuration Repositories**.
2. Clique sur **Add** et colle la ligne suivante en conservant la source officielle de CubeCoders.

   ```text
   Casimodo/amp_repo:main
   ```

3. Clique sur **Fetch Latest** (ou **Fetch**), puis actualise la page.
4. Dans **Create Instance**, tape **Tonton** pour retrouver tous les jeux et services de cette collection. Leurs noms commencent par `[Tonton]`, par exemple `[Tonton] Dirt Town - dtserver (Windows)`. Choisis le modèle adapté à ta machine et désactive le démarrage automatique le temps de préparer les fichiers.

AMP récupère les modèles directement depuis ce dépôt public. Aucun ZIP ni identifiant GitHub n’est nécessaire. [Consulter le guide de CubeCoders](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module#adding-custom-templates-to-amp).

Pour actualiser le catalogue, relance **Fetch Latest** et rafraîchis la page. Pour une instance existante, sauvegarde ses données et vérifie les changements du modèle avant de les appliquer. Les étapes de mise à jour du logiciel de jeu figurent dans chaque guide ci-dessous.

## Choisir un modèle Dirt Town

| Besoin | Modèle | Système | Ports par défaut |
| --- | --- | --- | --- |
| Retrouver la même sauvegarde Valley entre amis, même quand le premier hôte est absent | [Dedicated Host](dirttownhost.kvp) | Linux x86-64 | TCP 47852 |
| Faire tourner la simulation sur le serveur sans joueur connecté | [dtserver](dirttownserver.kvp) | Windows x64 | UDP 27015 et 27016 |

**Statut expérimental au 27 décembre 2026.** Les deux solutions sont communautaires et utilisent des clients différents. La [fiche Steam de Dirt Town](https://store.steampowered.com/app/5275590/Dirt_Town/) présente la coopération en ligne. Aucun serveur autonome officiel n’a été identifié. Les contrôles de configuration ont été testés sur des fichiers factices. Le démarrage sous AMP, la connexion et la reprise d’une sauvegarde restent à valider avec le jeu.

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

## Proposer un jeu ou signaler un problème

Tu peux aussi [ouvrir une issue sur GitHub](https://github.com/Casimodo/amp_repo/issues/new). Pour proposer un jeu, indique son nom, le système souhaité et, si possible, un lien vers sa documentation serveur. Pour un problème, précise le modèle, la version d’AMP et le message d’erreur. Masque les adresses privées, identifiants, jetons et invitations de partie avant de partager un journal.

## Ajouter et maintenir un modèle

AMP ajoute le préfixe `[Tonton]` depuis le fichier `manifest.json`. Garde le nom du jeu ou du service seul dans les champs `Meta.DisplayName` et `App.DisplayName` pour éviter de répéter le préfixe.

1. Vérifier la documentation de l’application et le [catalogue CubeCoders](https://github.com/CubeCoders/AMPTemplates). Identifier l’exécutable serveur, les systèmes pris en charge, les ports, la commande d’arrêt et les données persistantes.
2. Suivre le [guide Generic](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module). Placer à la racine un `.kvp` et ses manifestes JSON avec un nom court en minuscules. Générer un nouvel UUID pour `Meta.AppConfigId` et le conserver au fil des versions. Incrémenter `Meta.ConfigVersion` à chaque évolution du modèle.
3. Autoriser chaque fichier explicitement dans `.gitignore`. Compléter le tableau, les prérequis, la procédure et le statut des tests dans ce README. Vérifier les liens et les empreintes des téléchargements.
4. Exécuter `node validate.mjs` avec Node.js 20 ou plus récent. Le contrôle vérifie la liste de fichiers, les JSON, les identifiants, les références et les ports principaux. Il ne détecte pas les secrets à l’intérieur des fichiers autorisés.
5. Tester sur une instance isolée avant publication. Vérifier installation, démarrage, connexion, arrêt propre, restauration et mise à jour. Relire `git diff --cached` avant chaque commit.

Les clés, jetons, invitations privées, journaux, sauvegardes, binaires, réglages locaux et outils personnels restent hors du dépôt. Ne pas utiliser `git add -f` pour contourner la liste de publication.

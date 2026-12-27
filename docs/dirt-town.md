[← Catalogue AMP](../README.md#catalogue)

# Dirt Town

[![Bannière officielle de Dirt Town](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5275590/d94a07a1f6798bd0dfda188926617b9156889f25/header.jpg)](https://store.steampowered.com/app/5275590/Dirt_Town/)

Dans **Create Instance**, cherche **Tonton** et choisis le modèle adapté à ton usage. Désactive le démarrage automatique pendant la préparation de l’instance.

## Quel modèle choisir ?

| Besoin | Modèle | Système | Ports par défaut |
| --- | --- | --- | --- |
| Retrouver la même sauvegarde Valley entre amis, même quand le premier hôte est absent | [Dedicated Host](#linux) | Linux x86-64 | TCP 47852 |
| Faire tourner la simulation sur le serveur sans joueur connecté | [dtserver](#windows) | Windows x64 | UDP 27015 et 27016 |

**Statut expérimental au 27 décembre 2026.** Les deux solutions sont communautaires et utilisent des clients différents. La [fiche Steam de Dirt Town](https://store.steampowered.com/app/5275590/Dirt_Town/) présente la coopération en ligne. Aucun serveur autonome officiel n’a été identifié. Les contrôles de configuration ont été testés sur des fichiers factices. Le démarrage sous AMP, la connexion et la reprise d’une sauvegarde restent à valider avec le jeu.

## Linux

**[Modèle AMP · Dedicated Host](../dirttownhost.kvp)** · Linux x86-64 · TCP 47852

Le [coordinateur de Jeferson Henrique](https://github.com/jeferson-henrique/dirt-town-dedicated-host) garde la sauvegarde et organise la relève entre les joueurs. Le premier joueur connecté lance la session Steam sur son PC. Quand la salle est vide, la simulation s’arrête.

1. Prévoir Linux x86-64 avec glibc, OpenSSL, Bash, wget, certificats CA et GNU coreutils. Réserver **47852/TCP** dans AMP. Pour une partie par Internet, acheminer ce port vers la machine et vérifier qu’elle dispose d’une IPv4 publique accessible.
2. Lancer **Update** dans l’instance pour installer le [binaire Linux 0.6.9](https://github.com/jeferson-henrique/dirt-town-dedicated-host/releases/tag/v0.6.9). L’installateur vérifie le SHA-256 avant la première installation et conserve un exécutable déjà installé. Le coordinateur peut ensuite se mettre à jour lui-même. Vérifier son redémarrage après une mise à jour.
3. Renseigner **Dirt Town → Réseau → IPv4 publique** sans port. Dans **File Manager**, ouvrir le dossier qui contient déjà le fichier `dirttown-dedicated-host`. Déposer **une copie** de la sauvegarde Valley à côté de cet exécutable et la nommer exactement `valley.save`. Si l’exécutable est visible dès l’ouverture, rester à ce niveau. Le modèle a déjà créé le dossier de l’application.
4. Cliquer sur **Play**, puis chercher l’invitation dans `home/.local/share/dirt-town-dedicated-host/convite-amigos.txt` à partir du dossier de l’exécutable. Si elle manque, vérifier le journal et le dossier `~/.local/share/dirt-town-dedicated-host/` du compte de service. Partager l’invitation en privé.
5. Chaque joueur installe **Connect** sous Windows depuis les [versions du projet](https://github.com/jeferson-henrique/dirt-town-dedicated-host/releases). Vérifier que Connect prend en charge la version Steam installée avant de confier une vraie sauvegarde au coordinateur.

Sauvegarder tout `dirttownhost/`, y compris `home/`, une fois la salle vide et l’instance arrêtée. Un simple état « Running » dans AMP indique que le processus a démarré. Vérifier l’invitation et tester une reconnexion.

### Si Play affiche `/bin/bash failed with exit code 1`

Lire la dernière ligne de la console. Le message « Importer une copie de valley.save » des anciennes versions signifie que le contrôle préalable n’a pas trouvé de fichier non vide à l’emplacement attendu. À ce stade, le coordinateur n’a pas encore ouvert la sauvegarde.

Dans **File Manager**, ces deux fichiers doivent apparaître dans la même liste.

```text
├── dirttown-dedicated-host
└── valley.save
```

- Si un second dossier `dirttownhost` contient la sauvegarde, en copier le fichier un niveau plus haut, à côté de l’exécutable. Conserver l’original et ne pas écraser une sauvegarde existante.
- Vérifier les minuscules, l’extension unique `.save`, une taille supérieure à zéro et les droits de lecture du compte AMP. Si le transfert est incomplet, réimporter une copie.
- Utiliser une vraie sauvegarde de la carte Valley. Renommer une archive ZIP ou la sauvegarde d’une autre carte ne la convertit pas.

Relancer **Play**. La correction de l’emplacement suffit pour refaire le test avec l’ancien modèle.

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

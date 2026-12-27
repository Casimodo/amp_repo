# Ajouter un jeu ou un service

Le [catalogue](README.md#catalogue) regroupe les modèles par jeu ou service. Chaque titre possède un guide commun à ses variantes et une image qui permet de le reconnaître dans AMP.

## Préparer les fichiers AMP

1. Vérifie le [catalogue CubeCoders](https://github.com/CubeCoders/AMPTemplates) et la documentation de l’éditeur. Confirme les plateformes, l’exécutable, la procédure d’installation, les ports, la commande d’arrêt et les données à sauvegarder.
2. Suis le [guide Generic](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module). Garde les fichiers `.kvp` et leurs manifestes JSON à la racine pour la détection par AMP. Choisis un nom court en minuscules commun aux fichiers de chaque variante, comme `dirttownhost.kvp` et `dirttownhostports.json`.
3. Génère un UUID propre à chaque modèle pour `Meta.AppConfigId`. Conserve-le au fil des mises à jour et incrémente `Meta.ConfigVersion`. Le préfixe `[Tonton]` provient de `manifest.json`. Évite de le répéter dans `Meta.DisplayName` et `App.DisplayName`.

## Choisir une image

Privilégie une bannière officielle du jeu, lisible en miniature. Pour Steam, récupère l’adresse exacte de l’image d’en-tête du jeu. Ouvre-la sans connexion et vérifie le contenu et le format. Une bannière horizontale de 460 × 215 pixels convient à la collection.

Si aucune image adaptée n’est disponible, crée ou génère une illustration originale sur le thème du jeu ou du service. Conserve-la dans `assets/<nom>/header.png`, enregistre son chemin dans la liste de publication et utilise son URL HTTPS publique directe sur `raw.githubusercontent.com`. Vérifie le rendu une fois la branche publiée.

Dans chaque variante, renseigne `Meta.DisplayImageSource=url:` suivi de l’adresse HTTPS de l’image. Utilise la même adresse dans le tableau du catalogue et le guide. Indique la provenance du visuel dans le guide.

## Écrire le guide et publier

- Crée `docs/<nom>.md` en t’inspirant du [guide Dirt Town](docs/dirt-town.md). Prévois une section par variante avec un lien vers son KVP, les prérequis, les ports, les réglages, la connexion, les sauvegardes, les mises à jour et l’état des tests.
- Renseigne `Meta.ExtraSetupStepsURI` avec l’URL GitHub du guide et l’ancre de la section correspondante. Ajoute une seule ligne par jeu ou service dans le catalogue, avec un lien vers chaque variante.
- Dans `.gitignore`, autorise chaque nouveau fichier par son chemin exact. Pour un nouveau dossier, autorise le dossier, ignore son contenu par défaut et autorise ensuite les seuls fichiers à publier, comme pour `docs/`. Garde les clés, invitations privées, journaux, sauvegardes, binaires et outils personnels hors du dépôt.
- Avec Node.js 20 ou plus récent, lance `node validate.mjs` depuis la racine. Le contrôle hors ligne vérifie les fichiers, les JSON, les identifiants, les ports principaux et les liens entre les modèles, les images et les guides. Vérifie séparément les URL distantes et relis `git diff --cached` avant tout commit.
- Sur une instance de test, vérifie l’affichage du visuel, l’installation, le démarrage, la connexion, l’arrêt, la restauration et la mise à jour. Conserve le statut expérimental tant que ces essais restent incomplets.

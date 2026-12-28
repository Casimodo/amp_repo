# Serveurs AMP de tontonCasi

Des modèles communautaires pour héberger des jeux et des services avec le module **Generic** de [CubeCoders AMP](https://github.com/CubeCoders/AMPTemplates). Ajoute la source une fois, puis cherche **Tonton** dans AMP pour retrouver toute la collection.

**[🎥 Suivre tontonCasi sur Twitch](https://www.twitch.tv/tontoncasi) · [💬 Rejoindre mon Discord](https://discord.com/invite/qPSwbHNMRd)**

Passe me voir en live ou rejoins-nous sur Discord pour partager ta configuration et proposer le prochain jeu à ajouter.

## Ajouter la source dans AMP

Dans **ADS → Configuration → Instance Deployment → Configuration Repositories**, clique sur **Add** et colle cette ligne. Garde la source officielle de CubeCoders.

```text
Casimodo/amp_repo:main
```

1. Clique sur **Fetch Latest** (ou **Fetch**), puis actualise la page.
2. Ouvre **Create Instance** et recherche **Tonton**. Les modèles de la collection portent le préfixe `[Tonton]`.
3. Choisis un modèle dans le catalogue et suis son guide avant le premier démarrage. Pour [Relais Valley](docs/dirt-town.md#relais-valley), vérifie l’adresse des invitations dans **Configuration → Relais Valley** et lance **Update** avant **Play**.

Pour récupérer les nouveaux modèles, relance **Fetch Latest** et actualise la page. Pour mettre à jour un serveur existant, consulte le guide du jeu et sauvegarde tes données avant toute modification. [Aide de CubeCoders](https://github.com/CubeCoders/AMP/wiki/Configuring-the-%27Generic%27-AMP-module#adding-custom-templates-to-amp)

## Catalogue

| Jeu ou service | Modèles et guides d’installation | Statut |
| --- | --- | --- |
| [![Dirt Town](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5275590/d94a07a1f6798bd0dfda188926617b9156889f25/header.jpg)](docs/dirt-town.md) | **[Dirt Town](docs/dirt-town.md)** <br> [Linux · Relais Valley](docs/dirt-town.md#relais-valley) — réserver la partie sur le site et garder cinq versions <br> [Windows · dtserver](docs/dirt-town.md#windows) — faire tourner le monde en continu | Expérimental |

**Expérimental** indique que le modèle reste à tester en conditions réelles dans AMP. Utilise une copie de ta sauvegarde pour les premiers essais.

## Participer

- **Proposer un jeu** — [ouvre une demande](https://github.com/Casimodo/amp_repo/issues/new) avec son nom, le système souhaité et un lien vers la documentation serveur si tu en as un.
- **Signaler un problème** — indique le modèle, la version d’AMP, le système et le message d’erreur. Masque les identifiants, adresses, invitations privées et jetons avant de partager un journal.
- **Ajouter un modèle** — suis le [guide de contribution](CONTRIBUTING.md) pour préparer les fichiers AMP, l’image et la documentation.

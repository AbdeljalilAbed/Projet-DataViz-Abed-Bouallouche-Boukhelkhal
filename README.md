# Réseaux sociaux et bien-être étudiant

Projet de visualisation interactive de données — Université Lyon 1 · Master 2 · 2026–2027 (Groupe 07)

🔗 **Visualisation en ligne :** https://<votre-org>.github.io/Projet-DataViz-Abed-Bouallouche-Boukhelkhal/

## Objectif

Rendre lisible et interactif le lien entre l'usage quotidien des réseaux sociaux et le bien-être déclaré des étudiants (sommeil, santé mentale, conflits, réussite académique), pour un public non expert.

## Contenu du dashboard

Le dashboard est organisé en quatre parties :

1. **Vue générale** : comprendre les données (effectifs, temps d'usage, plateformes).
2. **Usage des réseaux** : comparer les habitudes selon les plateformes.
3. **Bien-être étudiant** : explorer les associations entre usage, sommeil, santé mentale et impact académique.
4. **Profils étudiants** : identifier les différences selon le genre, le niveau d'études, le statut relationnel et la région.

## Données

| Source                                               | Description                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `SSMAddiction.csv`                                   | Source principale : 705 étudiants, 13 variables (Kaggle)                                          |
| `student_productivity_distraction_dataset_20000.csv` | Source complémentaire : 20 000 observations sur les usages numériques et la productivité (Kaggle) |
| Questionnaire du groupe                              | Données collectées auprès de proches, anonymes, distinguées par une colonne `Source`              |

**Limites :** données auto-déclarées, photographie à un instant donné, représentativité inconnue. Les résultats montrent des associations, pas des relations de causalité.

## Technologies

- D3.js (v7)
- HTML / CSS / JavaScript
- Python pour la préparation des données
- GitHub Pages pour le déploiement

## Lancer le projet en local

```bash
git clone https://github.com/<votre-org>/Projet-DataViz-Abed-Bouallouche-Boukhelkhal.git
cd Projet-DataViz-Abed-Bouallouche-Boukhelkhal
python -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans le navigateur.

## Structure du dépôt

```
index.html      page principale
css/            styles
js/             code D3 (un fichier par graphique)
data/           données brutes, traitées et géographiques
scripts/        préparation des données

```

## Équipe

- Abed Abdeljalil Wassim
- Bouallouche Lina
- Aissam Eddine Boukhelkhal

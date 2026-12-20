#!/usr/bin/env python3
"""
prepare_ssma.py : préparation de SSMAddiction.csv pour la partie 1 « Vue générale ».

Usage (depuis la racine du dépôt) :
    python scripts/prepare_ssma.py                       # data/raw -> data/clean
    python scripts/prepare_ssma.py --raw data/raw --clean data/clean

Entrée (jamais modifiée) :
    data/raw/SSMAddiction.csv

Sorties dans data/clean/ :
    students_clean.csv            705 étudiants, types corrigés + variables dérivées (base de toutes les vues)
    kpis.json                     indicateurs clés (étudiants, usage moyen, pays, plateformes, ...)
    hist_usage.csv                histogramme du temps d'usage quotidien (tranches d'1 h)
    hist_usage_by_platform.csv    même histogramme par plateforme (pour surligner une catégorie)
    platform_share.csv            effectif et part de chaque plateforme principale
    composition.csv               composition de l'échantillon (genre, niveau, statut, impact, âge)
    data_dictionary.csv           dictionnaire de données de students_clean.csv

Convention de tranches (identique partout, y compris dans les futures vues) : intervalles FERMÉS À DROITE.
    « 2–3 » signifie 2 < usage ≤ 3 ; « ≤2 » signifie usage ≤ 2 ; « >5 » signifie usage > 5.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

# --------------------------------------------------------------------------- #
# Paramètres
# --------------------------------------------------------------------------- #
MAIN_FILE = "SSMAddiction.csv"
MIN_PLATFORM_N = 30                     # plateforme avec n < 30 : signalée « faible effectif »
HIST_EDGES = list(range(1, 10))         # tranches (1,2], (2,3], ..., (8,9]
USAGE_BINS = [-np.inf, 2, 3, 4, 5, np.inf]
USAGE_LABELS = ["≤2", "2–3", "3–4", "4–5", ">5"]

# Valeurs annoncées dans le document de cadrage (simple vérification, pas une contrainte)
EXPECTED = {"students": 705, "countries": 110, "platforms": 12}

COLS = ["Student_ID", "Age", "Gender", "Academic_Level", "Country", "Avg_Daily_Usage_Hours",
        "Most_Used_Platform", "Affects_Academic_Performance", "Sleep_Hours_Per_Night",
        "Mental_Health_Score", "Relationship_Status", "Conflicts_Over_Social_Media", "Addicted_Score"]

NUM_RANGES = {  # plages du cadrage : une valeur hors plage arrête le script
    "Age": (18, 24),
    "Avg_Daily_Usage_Hours": (1.5, 8.5),
    "Sleep_Hours_Per_Night": (3.8, 9.6),
    "Mental_Health_Score": (4, 9),
    "Conflicts_Over_Social_Media": (0, 5),
    "Addicted_Score": (2, 9),
}
ALLOWED = {
    "Gender": {"Female", "Male"},
    "Academic_Level": {"High School", "Undergraduate", "Graduate"},
    "Relationship_Status": {"Single", "In Relationship", "Complicated"},
    "Affects_Academic_Performance": {"Yes", "No"},
}
GENDER_FR = {"Female": "Femme", "Male": "Homme"}
LEVEL_FR = {"High School": "Lycée", "Undergraduate": "Licence", "Graduate": "Master"}
REL_FR = {"Single": "Célibataire", "In Relationship": "En couple", "Complicated": "Compliqué"}
IMPACT_FR = {"Yes": "Oui", "No": "Non"}

DICTIONARY = [
    ("Student_ID", "entier", "", "Identifiant de l'étudiant"),
    ("Age", "entier", "années", "Âge (18–24)"),
    ("Gender", "catégorie", "Female / Male", "Genre"),
    ("Academic_Level", "catégorie", "High School / Undergraduate / Graduate", "Niveau d'études"),
    ("Country", "catégorie", "110 pays", "Pays de résidence"),
    ("Avg_Daily_Usage_Hours", "décimal", "heures/jour", "Temps quotidien moyen sur les réseaux sociaux (1,5–8,5)"),
    ("Most_Used_Platform", "catégorie", "12 plateformes", "Plateforme la plus utilisée"),
    ("Affects_Academic_Performance", "catégorie", "Yes / No", "Impact académique déclaré"),
    ("Sleep_Hours_Per_Night", "décimal", "heures/nuit", "Sommeil moyen déclaré (3,8–9,6)"),
    ("Mental_Health_Score", "entier", "4–9", "Score de santé mentale déclaré (plus haut = meilleur)"),
    ("Relationship_Status", "catégorie", "Single / In Relationship / Complicated", "Statut relationnel"),
    ("Conflicts_Over_Social_Media", "entier", "0–5", "Conflits liés aux réseaux sociaux"),
    ("Addicted_Score", "entier", "2–9", "Score d'addiction déclaré (plus haut = plus addict)"),
    ("Usage_Bin", "catégorie", "≤2, 2–3, 3–4, 4–5, >5", "Tranche d'usage quotidien (intervalles fermés à droite)"),
    ("Impact", "0/1", "", "1 si impact académique déclaré (Yes), 0 sinon ; sa moyenne × 100 = part en %"),
    ("Platform_Group", "catégorie", "", f"Plateforme, ou « Autres » si son effectif est < {MIN_PLATFORM_N}"),
    ("Platform_Low_N", "booléen", "", f"Vrai si la plateforme a moins de {MIN_PLATFORM_N} étudiants"),
    ("Gender_FR", "catégorie", "", "Libellé français du genre"),
    ("Academic_Level_FR", "catégorie", "", "Libellé français du niveau (Graduate = Master)"),
    ("Relationship_Status_FR", "catégorie", "", "Libellé français du statut relationnel"),
]


# --------------------------------------------------------------------------- #
# Utilitaires
# --------------------------------------------------------------------------- #
def log(msg: str) -> None:
    print(msg, flush=True)


def warn(msg: str) -> None:
    print(f"  [!] {msg}", flush=True)


def save_csv(df: pd.DataFrame, path: Path) -> None:
    out = df.copy()
    for c in out.columns:
        if pd.api.types.is_float_dtype(out[c]):
            out[c] = out[c].round(3)
    out.to_csv(path, index=False, encoding="utf-8")
    log(f"  -> {path} ({len(out)} lignes)")


# --------------------------------------------------------------------------- #
# 1. Chargement et contrôles
# --------------------------------------------------------------------------- #
def load_and_check(path: Path) -> pd.DataFrame:
    log(f"[1] Chargement : {path}")
    df = pd.read_csv(path, encoding="utf-8-sig")
    df.columns = df.columns.str.strip()

    missing_cols = [c for c in COLS if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Colonnes manquantes : {missing_cols}")
    df = df[COLS].copy()

    n_na = int(df.isna().sum().sum())
    n_dup_id = int(df["Student_ID"].duplicated().sum())
    n_dup_rows = int(df.drop(columns="Student_ID").duplicated().sum())
    log(f"  {len(df)} lignes, {df.shape[1]} colonnes ; valeurs manquantes : {n_na} ; "
        f"ID dupliqués : {n_dup_id} ; lignes identiques hors ID : {n_dup_rows}")
    if n_na or n_dup_id:
        raise ValueError("Valeurs manquantes ou ID dupliqués")
    if n_dup_rows:
        warn("Lignes identiques hors ID : possibles doublons (conservées, à examiner).")
    return df


# --------------------------------------------------------------------------- #
# 2. Nettoyage et typage
# --------------------------------------------------------------------------- #
def clean(df: pd.DataFrame) -> pd.DataFrame:
    log("[2] Nettoyage et typage")
    for c in ["Gender", "Academic_Level", "Country", "Most_Used_Platform",
              "Affects_Academic_Performance", "Relationship_Status"]:
        df[c] = df[c].astype("string").str.strip()
    for c in ["Student_ID", *NUM_RANGES]:
        df[c] = pd.to_numeric(df[c], errors="raise")
    for c in ["Student_ID", "Age", "Mental_Health_Score", "Conflicts_Over_Social_Media",
              "Addicted_Score"]:
        df[c] = df[c].astype(int)

    for c, (lo, hi) in NUM_RANGES.items():
        bad = int(((df[c] < lo) | (df[c] > hi)).sum())
        if bad:
            raise ValueError(f"{c} : {bad} valeur(s) hors de [{lo}, {hi}]")
    for c, allowed in ALLOWED.items():
        unknown = sorted(set(df[c]) - allowed)
        if unknown:
            raise ValueError(f"{c} : modalité(s) inattendue(s) {unknown}")

    # Variantes de casse/espaces dans les libellés (ex. « USA » vs « usa »)
    for c in ["Country", "Most_Used_Platform"]:
        vals = df[c].unique()
        if len(vals) != len({v.lower() for v in vals}):
            warn(f"{c} : libellés qui ne diffèrent que par la casse, à harmoniser.")
    if not df["Avg_Daily_Usage_Hours"].between(HIST_EDGES[0], HIST_EDGES[-1], inclusive="right").all():
        raise ValueError("Usage quotidien hors des tranches de l'histogramme.")
    return df


# --------------------------------------------------------------------------- #
# 3. Variables dérivées
# --------------------------------------------------------------------------- #
def derive(df: pd.DataFrame) -> pd.DataFrame:
    log("[3] Variables dérivées")
    df = df.copy()
    df["Usage_Bin"] = pd.cut(df["Avg_Daily_Usage_Hours"], bins=USAGE_BINS, labels=USAGE_LABELS,
                             right=True)
    df["Impact"] = (df["Affects_Academic_Performance"] == "Yes").astype(int)

    counts = df["Most_Used_Platform"].value_counts()
    rare = set(counts[counts < MIN_PLATFORM_N].index)
    df["Platform_Group"] = df["Most_Used_Platform"].where(~df["Most_Used_Platform"].isin(rare),
                                                          "Autres")
    df["Platform_Low_N"] = df["Most_Used_Platform"].isin(rare)
    log(f"  Plateformes à faible effectif (n < {MIN_PLATFORM_N}) regroupées dans « Autres » : "
        f"{sorted(rare)}")

    df["Gender_FR"] = df["Gender"].map(GENDER_FR)
    df["Academic_Level_FR"] = df["Academic_Level"].map(LEVEL_FR)
    df["Relationship_Status_FR"] = df["Relationship_Status"].map(REL_FR)
    return df


# --------------------------------------------------------------------------- #
# 4. Indicateurs clés
# --------------------------------------------------------------------------- #
def compute_kpis(df: pd.DataFrame) -> dict:
    u = df["Avg_Daily_Usage_Hours"]
    k = {
        "n_students": int(len(df)),
        "n_countries": int(df["Country"].nunique()),
        "n_platforms": int(df["Most_Used_Platform"].nunique()),
        "usage_mean": float(u.mean()),
        "usage_median": float(u.median()),
        "usage_min": float(u.min()),
        "usage_max": float(u.max()),
        "sleep_mean": float(df["Sleep_Hours_Per_Night"].mean()),
        "mental_mean": float(df["Mental_Health_Score"].mean()),
        "addicted_mean": float(df["Addicted_Score"].mean()),
        "impact_pct": float(df["Impact"].mean() * 100),
        "age_mean": float(df["Age"].mean()),
        "most_used_platform": str(df["Most_Used_Platform"].value_counts().idxmax()),
    }
    return {key: (round(v, 3) if isinstance(v, float) else v) for key, v in k.items()}


# --------------------------------------------------------------------------- #
# 5. Histogramme du temps d'usage
# --------------------------------------------------------------------------- #
_HIST_LABELS = [f"{a}–{b}" for a, b in zip(HIST_EDGES[:-1], HIST_EDGES[1:])]


def _hist_counts(series: pd.Series) -> pd.Series:
    cat = pd.cut(series, bins=HIST_EDGES, labels=_HIST_LABELS, right=True)
    return cat.value_counts(sort=False).reindex(_HIST_LABELS, fill_value=0)  # garde les tranches vides


def hist_usage(df: pd.DataFrame) -> pd.DataFrame:
    counts = _hist_counts(df["Avg_Daily_Usage_Hours"])
    out = pd.DataFrame({"bin_label": _HIST_LABELS, "x0": HIST_EDGES[:-1], "x1": HIST_EDGES[1:],
                        "n": counts.values})
    out["pct"] = out["n"] / out["n"].sum() * 100
    return out


def hist_usage_by_platform(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for group, sub in df.groupby("Platform_Group"):
        counts = _hist_counts(sub["Avg_Daily_Usage_Hours"])
        for label, x0, x1, n in zip(_HIST_LABELS, HIST_EDGES[:-1], HIST_EDGES[1:], counts.values):
            rows.append({"Platform_Group": group, "bin_label": label, "x0": x0, "x1": x1, "n": int(n),
                         "pct_of_group": n / len(sub) * 100, "group_n": len(sub)})
    return pd.DataFrame(rows)


# --------------------------------------------------------------------------- #
# 6. Répartition des plateformes et composition de l'échantillon
# --------------------------------------------------------------------------- #
def platform_share(df: pd.DataFrame) -> pd.DataFrame:
    s = df["Most_Used_Platform"].value_counts().rename_axis("Platform").reset_index(name="n")
    s["pct"] = s["n"] / len(df) * 100
    s["low_n"] = s["n"] < MIN_PLATFORM_N
    s["Platform_Group"] = np.where(s["low_n"], "Autres", s["Platform"])
    return s


def composition(df: pd.DataFrame) -> pd.DataFrame:
    specs = [("Gender", "Genre", "Gender_FR"),
             ("Academic_Level", "Niveau d'études", "Academic_Level_FR"),
             ("Relationship_Status", "Statut relationnel", "Relationship_Status_FR"),
             ("Affects_Academic_Performance", "Impact académique déclaré", None),
             ("Age", "Âge", None)]
    rows = []
    for col, title, fr_col in specs:
        counts = df[col].value_counts()
        if col == "Age":
            counts = counts.sort_index()
        for modality, n in counts.items():
            if fr_col:
                label = df.loc[df[col] == modality, fr_col].iloc[0]
            elif col == "Affects_Academic_Performance":
                label = IMPACT_FR[modality]
            else:
                label = str(modality)
            rows.append({"variable": col, "variable_label": title, "modality": str(modality),
                         "label_fr": label, "n": int(n), "pct": n / len(df) * 100})
    return pd.DataFrame(rows)


# --------------------------------------------------------------------------- #
# 7. Rapport de vérification
# --------------------------------------------------------------------------- #
def report(kpis: dict, hist: pd.DataFrame, share: pd.DataFrame) -> None:
    log("[7] Vérification par rapport au cadrage")
    for key, label in [("n_students", "étudiants"), ("n_countries", "pays"),
                       ("n_platforms", "plateformes")]:
        exp = EXPECTED[{"n_students": "students", "n_countries": "countries",
                        "n_platforms": "platforms"}[key]]
        flag = "OK" if kpis[key] == exp else f"ÉCART (cadrage : {exp})"
        log(f"  {label:<12} {kpis[key]:>5}   {flag}")
    log(f"  usage moyen  {kpis['usage_mean']:.2f} h/jour "
        f"(min {kpis['usage_min']}, médiane {kpis['usage_median']}, max {kpis['usage_max']})")
    log("  Histogramme (étudiants par tranche d'heures) :")
    log("    " + " | ".join(f"{r.bin_label}: {r.n}" for r in hist.itertuples()))
    log("  Plateformes : " + ", ".join(f"{r.Platform} {r.n}" for r in share.itertuples()))


# --------------------------------------------------------------------------- #
# Programme principal
# --------------------------------------------------------------------------- #
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--raw", type=Path, default=Path("data/raw"), help="dossier des CSV d'origine")
    ap.add_argument("--clean", type=Path, default=Path("data/clean"), help="dossier de sortie")
    args = ap.parse_args()
    args.clean.mkdir(parents=True, exist_ok=True)

    df = derive(clean(load_and_check(args.raw / MAIN_FILE)))

    log("[4-6] Calcul des tables pour la vue générale")
    kpis = compute_kpis(df)
    hist = hist_usage(df)
    share = platform_share(df)

    log("[8] Export")
    save_csv(df, args.clean / "students_clean.csv")
    kpi_path = args.clean / "kpis.json"
    kpi_path.write_text(json.dumps(kpis, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    log(f"  -> {kpi_path}")
    save_csv(hist, args.clean / "hist_usage.csv")
    save_csv(hist_usage_by_platform(df), args.clean / "hist_usage_by_platform.csv")
    save_csv(share, args.clean / "platform_share.csv")
    save_csv(composition(df), args.clean / "composition.csv")
    save_csv(pd.DataFrame(DICTIONARY, columns=["column", "type", "unit_or_values", "description"]),
             args.clean / "data_dictionary.csv")

    report(kpis, hist, share)
    log("Terminé.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, FileNotFoundError) as e:
        print(f"ERREUR : {e}", file=sys.stderr)
        sys.exit(1)
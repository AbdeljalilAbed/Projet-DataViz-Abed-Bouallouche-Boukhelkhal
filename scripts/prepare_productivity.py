#!/usr/bin/env python3
"""Préparation indépendante du dataset Student Productivity (pandas, numpy)."""
import argparse
from pathlib import Path
import numpy as np
import pandas as pd

MAIN_FILE = 'student_productivity_distraction_dataset_20000.csv'
RANGES = {
    'age': (17, 29), 'study_hours_per_day': (0, 24),
    'sleep_hours': (0, 24), 'phone_usage_hours': (0, 24),
    'social_media_hours': (0, 24), 'youtube_hours': (0, 24),
    'gaming_hours': (0, 24), 'breaks_per_day': (0, None),
    'coffee_intake_mg': (0, None), 'exercise_minutes': (0, 1440),
    'assignments_completed': (0, None), 'attendance_percentage': (0, 100),
    'stress_level': (1, 10), 'focus_score': (0, 100),
    'final_grade': (0, 100), 'productivity_score': (0, 100),
}
INTEGERS = ['student_id', 'age', 'breaks_per_day', 'assignments_completed', 'stress_level']
COLS = ['student_id', 'age', 'gender', *[c for c in RANGES if c != 'age']]
def load_and_check(path):
    df = pd.read_csv(path, encoding='utf-8-sig')
    df.columns = df.columns.str.strip()
    if df.columns.duplicated().any():
        raise ValueError('Noms de colonnes dupliqués')
    if set(df.columns) != set(COLS):
        raise ValueError(f'Colonnes manquantes : {set(COLS)-set(df.columns)} ; inattendues : {set(df.columns)-set(COLS)}')
    df = df[COLS].copy()
    df['gender'] = df['gender'].astype('string').str.strip().str.title()
    if df.empty or df.isna().any().any() or df['gender'].eq('').any():
        raise ValueError('Fichier vide ou valeurs manquantes')
    if not df['gender'].isin(['Female', 'Male', 'Other']).all():
        raise ValueError('Genre inattendu')
    for c in ['student_id', *RANGES]:
        df[c] = pd.to_numeric(df[c], errors='raise')
        if not np.isfinite(df[c]).all():
            raise ValueError(f'{c} : valeur non finie')
    for c in INTEGERS:
        if not df[c].mod(1).eq(0).all():
            raise ValueError(f'{c} : entier attendu')
        df[c] = df[c].astype('int64')
    if df['student_id'].duplicated().any() or df['student_id'].le(0).any():
        raise ValueError('Identifiants invalides ou dupliqués')
    for c, (lo, hi) in RANGES.items():
        bad = df[c].lt(lo) | (df[c].gt(hi) if hi is not None else False)
        if bad.any():
            raise ValueError(f'{c} : {bad.sum()} valeurs hors plage [{lo}, {hi}]')
    return df


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raw', type=Path, default=Path('data/raw'))
    parser.add_argument('--clean', type=Path, default=Path('data/clean'))
    args = parser.parse_args()
    df = load_and_check(args.raw / MAIN_FILE)
    print(f"Dimensions : {len(df)} lignes, {len(df.columns)} colonnes")
    print(f"Valeurs manquantes : {df.isna().sum().sum()}")
    print(f"Identifiants dupliqués : {df.student_id.duplicated().sum()}")
    print(f"Profils identiques hors ID : {df.drop(columns='student_id').duplicated().sum()}")
    print("Types et plages numériques : OK")
    if len(df) != 20000:
        print("Attention : effectif différent de 20 000.")
    # Alertes informatives : les activités peuvent se chevaucher.
    print(f"Réseaux > téléphone : {(df.social_media_hours > df.phone_usage_hours).sum()}")
    print(f"Somme sommeil + études + réseaux > 24 h : {((df.sleep_hours + df.study_hours_per_day + df.social_media_hours) > 24).sum()}")
    args.clean.mkdir(parents=True, exist_ok=True)
    output = args.clean / 'productivity_clean.csv'
    df.to_csv(output, index=False, encoding='utf-8')
    print(f"Export terminé : {output}")


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError) as exc:
        raise SystemExit(f'ERREUR : {exc}')

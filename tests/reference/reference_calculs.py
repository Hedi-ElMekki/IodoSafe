"""Implémentation de référence indépendante (Expert Python).

Écrite à partir des publications et des décisions validées (récapitulatif de la phase 1), SANS
reprendre le code TypeScript de l'application. Elle produit cas_attendus.json, que les tests Vitest
comparent aux résultats de l'application : deux implémentations écrites séparément qui donnent les
mêmes chiffres, c'est la preuve que les règles sont bien codées.

Constantes recopiées des sources (pas du fichier de configuration) :
- CKD-EPI 2009 : Levey AS et al. Ann Intern Med 2009;150:604-612 (sans coefficient ethnique).
- CKD-EPI 2021 : Inker LA et al. N Engl J Med 2021;385:1737-1749.
- Schwartz révisée : Schwartz GJ et al. J Am Soc Nephrol 2009;20:629-637 (validée de 1 à 16 ans).
- Démonstration et règles : Q13-Q17 (grille, enfant, plafond), Q20-Q23 (âges, seuil), Q22 (écart),
  §7.2 (fourchettes, débit 5 mL/s, sérum 40 mL au même débit, délai 6 s), §8.1 (7-15 mL/kg, seuil 15).

Usage : python3 -I tests/reference/reference_calculs.py
"""

import json
import math
from pathlib import Path

UMOL_PAR_MGDL = 88.4  # masse molaire de la créatinine 113,12 g/mol
MG_L_PAR_MGDL = 10


def proche(a, b):
    return math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)


def position(x, mini, maxi):
    if x < mini and not proche(x, mini):
        return "en_dessous"
    if x > maxi and not proche(x, maxi):
        return "au_dessus"
    return "dans"


def ckd_epi_2009(scr, age, femme):
    k, a = (0.7, -0.329) if femme else (0.9, -0.411)
    return 141 * min(scr / k, 1) ** a * max(scr / k, 1) ** -1.209 * 0.993 ** age * (1.018 if femme else 1)


def ckd_epi_2021(scr, age, femme):
    k, a = (0.7, -0.241) if femme else (0.9, -0.302)
    return 142 * min(scr / k, 1) ** a * max(scr / k, 1) ** -1.200 * 0.9938 ** age * (1.012 if femme else 1)


def schwartz(taille_cm, scr):
    return 0.413 * taille_cm / scr


def a_risque(dfg, seuil=30):
    # Q23 : comparaison de la valeur affichée (1 décimale), strictement sous le seuil.
    return round(dfg, 1) < seuil


def dose_adulte(poids):
    # Q13, Q14 : 35 / 40 / 50 mL à 370 mgI/mL ; < 50 | 50 ≤ p ≤ 90 | > 90 kg.
    if poids < 50:
        return 1, 35 * 370 / 1000
    if poids <= 90:
        return 2, 40 * 370 / 1000
    return 3, 50 * 370 / 1000


def dose_enfant(poids):
    # Q16, Q17 : 370 mgI/kg, plafond 14,8 gI.
    au_poids = poids * 370 / 1000
    plafond = 40 * 370 / 1000
    plafonne = au_poids > plafond and not proche(au_poids, plafond)
    return (plafond if plafonne else au_poids), plafonne


def r(x):
    return round(x, 10)


cas = {k: [] for k in ["egfr", "schwartz", "conversion", "dose_adulte", "dose_enfant", "injection",
                       "hydratation", "ecart"]}

# eDFG adulte : exemple Q18 (homme 70 ans, 200 µmol/L), cas autour de κ et du seuil de 30,
# et deux cas courants (homme 50 ans 1,0 mg/dL ; femme 60 ans 1,2 mg/dL).
for sexe, age, umol in [("M", 70, 200), ("M", 60, 100), ("F", 75, 150), ("F", 30, 50), ("M", 18, 80),
                        ("M", 45, 0.9 * UMOL_PAR_MGDL), ("F", 45, 0.7 * UMOL_PAR_MGDL), ("F", 88, 400),
                        ("M", 50, 1.0 * UMOL_PAR_MGDL), ("F", 60, 1.2 * UMOL_PAR_MGDL), ("M", 80, 190)]:
    scr = umol / UMOL_PAR_MGDL
    f = sexe == "F"
    d9, d21 = ckd_epi_2009(scr, age, f), ckd_epi_2021(scr, age, f)
    cas["egfr"].append({"sexe": sexe, "age": age, "creatinine_umol": r(umol),
                        "ckd2009": r(d9), "affiche2009": round(d9, 1), "risque2009": a_risque(d9),
                        "ckd2021": r(d21), "affiche2021": round(d21, 1), "risque2021": a_risque(d21)})

# Schwartz : exemple Q21 (140 cm, 50 µmol/L ≈ 102) ; validation 1 ≤ âge < 16 (Q20, Q21).
for age, taille, umol in [(10, 140, 50), (5, 110, 30), (14, 160, 70), (0.5, 65, 25), (16, 170, 80), (1, 75, 20)]:
    d = schwartz(taille, umol / UMOL_PAR_MGDL)
    cas["schwartz"].append({"age": age, "taille": taille, "creatinine_umol": umol, "dfg": r(d),
                            "affiche": round(d, 1), "hors_validation": not (1 <= age < 16)})

# Conversions de la créatinine vers mg/dL, selon l'unité du laboratoire.
for valeur, unite in [(106, "umol_L"), (12, "mg_L"), (1.2, "mg_dL"), (884, "umol_L")]:
    mgdl = {"umol_L": valeur / UMOL_PAR_MGDL, "mg_L": valeur / MG_L_PAR_MGDL, "mg_dL": valeur}[unite]
    cas["conversion"].append({"valeur": valeur, "unite": unite, "mgdl": r(mgdl)})

# Dose adulte : bornes de la grille, aux deux concentrations ; volume affiché à 0,1 mL ;
# la borne haute de la fourchette de volume (35-50 mL, §7.2) sert de plafond adulte.
for poids in [45, 49.9, 50, 70, 90, 90.1, 120]:
    tranche, gi = dose_adulte(poids)
    for conc in (350, 370):
        vol = round(gi * 1000 / conc, 1)
        cas["dose_adulte"].append({"poids": poids, "conc": conc, "tranche": tranche, "dose_gi": r(gi),
                                   "volume_ml": vol, "dose_proposee_gi": r(vol * conc / 1000),
                                   "position_volume": position(vol, 35, 50)})

# Dose enfant : plafond atteint à 40 kg ; exemple Q20 (17 ans, 65 kg) ; fourchette 1-2 mL/kg (§7.3).
for age, poids in [(4, 10), (10, 30), (12, 39.9), (12, 40), (15, 45), (17, 65), (8, 23.7)]:
    gi, plafonne = dose_enfant(poids)
    for conc in (350, 370):
        vol = round(gi * 1000 / conc, 1)
        if vol * conc / 1000 > 40 * 370 / 1000 and not proche(vol * conc / 1000, 40 * 370 / 1000):
            vol = math.floor(gi * 1000 / conc * 10 + 1e-9) / 10  # ne jamais dépasser le plafond
        ml_kg = 370 / conc
        cas["dose_enfant"].append({"age": age, "poids": poids, "conc": conc, "dose_gi": r(gi), "plafonne": plafonne,
                                   "volume_ml": vol, "dose_proposee_gi": r(vol * conc / 1000),
                                   "ml_par_kg": r(ml_kg), "position_ml_kg": position(ml_kg, 1, 2)})

# Injection (§7.2 : 40 mL à 5 mL/s = 8 s). Débit limité seulement par un cathéter ou des veines
# fragiles configurés ; ici une table d'essai 18G = 6, 20G = 4 et veines fragiles = 3 mL/s.
TABLE = {"18G": 6, "20G": 4}
for volume, calibre, fragiles, table, max_fragiles in [
        (40, None, False, {}, None), (35, None, False, {}, None), (52.9, "18G", False, {}, None),
        (40, "18G", False, TABLE, None), (40, "20G", False, TABLE, None),
        (40, None, True, {}, None), (40, "18G", True, TABLE, 3)]:
    debit, limite = 5, "protocole"
    if calibre in table and table[calibre] < debit:
        debit, limite = table[calibre], "catheter"
    if fragiles and max_fragiles is not None and max_fragiles < debit:
        debit, limite = max_fragiles, "veines_fragiles"
    cas["injection"].append({"volume": volume, "calibre": calibre, "fragiles": fragiles, "table": table,
                             "max_fragiles": max_fragiles, "debit": debit, "limite": limite,
                             "duree_bolus": r(volume / debit), "serum": 40, "duree_serum": r(40 / debit),
                             "delai": 6, "position_debit": position(debit, 4, 6)})

# Hydratation : 7 à 15 mL/kg (§8.1), à adapter si l'eDFG affiché est < 15.
for poids, dfg in [(70, None), (55.5, 14.9), (120, 15.0)]:
    cas["hydratation"].append({"poids": poids, "dfg": dfg, "min": r(poids * 7), "max": r(poids * 15),
                               "a_adapter": dfg is not None and dfg < 15})

# Écart en iode (Q22) : 14,8 gI → 45 mL à 370 = 16,65 gI = +12,5 % ; tolérance 0 % puis 10 %.
for ref, choisi in [(14.8, 45 * 370 / 1000), (14.8, 40 * 370 / 1000), (14.8, 38 * 370 / 1000),
                    (12.95, 35 * 370 / 1000), (14.8, 14.06)]:
    pct = (choisi - ref) / ref * 100
    cas["ecart"].append({"reference": r(ref), "choisi": r(choisi), "ecart_pct": r(pct),
                         "depasse_0": not proche(ref, choisi),
                         "depasse_10": abs(pct) > 10 and not proche(abs(pct), 10)})

sortie = Path(__file__).with_name("cas_attendus.json")
sortie.write_text(json.dumps(cas, indent=1, ensure_ascii=False) + "\n")
print(f"{sum(len(v) for v in cas.values())} cas écrits dans {sortie.name}")

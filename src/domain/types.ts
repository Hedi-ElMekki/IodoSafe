// Types partagés par les calculs (partie 2) et les règles d'alerte (partie 3).

export type Sexe = 'F' | 'M';
export type Categorie = 'adulte' | 'enfant';

/** Position d'une valeur par rapport à une fourchette { min, max } (bornes incluses). */
export type Position = 'en_dessous' | 'dans' | 'au_dessus';

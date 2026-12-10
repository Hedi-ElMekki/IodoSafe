import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CarteAlerte } from '../../src/ui/kit';

describe('Présentation de l’alerte de créatinine estimée', () => {
  it('affiche en rouge un message explicitement non bloquant', () => {
    const html = renderToStaticMarkup(createElement(CarteAlerte, { alerte: {
      code: 'CREATININE_ESTIMEE_ELEVEE', gravite: 'attention', titre: 'Créatinine estimée élevée', message: 'Vérifier', regle: 'Seuil fictif', source: 'Test', radiologue: 'apres_coup', clotureSansAvisInterdite: false,
    } }));
    expect(html).toContain('bg-bloquant-subtle');
    expect(html).toContain('ALERTE NON BLOQUANTE');
  });
});

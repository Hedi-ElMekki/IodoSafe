/** @type {import('tailwindcss').Config} */
// Jetons de la maquette validée (page « Styles » Figma, base EHR-Med) : thème clair seulement pour
// l'instant ; le thème sombre sera repris plus tard (darkMode 'class' : jamais activé automatiquement).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        page: '#F4F5F7',
        surface: { DEFAULT: '#FFFFFF', subtle: '#EEEFF1' },
        texte: { DEFAULT: '#2D2D2D', secondaire: '#686868' },
        bordure: '#E6E8EC',
        accent: { DEFAULT: '#326BF1', fonce: '#2452C4', subtle: '#EAF0FE' },
        bloquant: { DEFAULT: '#D92D20', texte: '#B42318', subtle: '#FEF3F2' },
        attention: { DEFAULT: '#B54708', subtle: '#FFFAEB' },
        valide: { DEFAULT: '#067647', subtle: '#ECFDF3' },
        info: { DEFAULT: '#5A5A5A', subtle: '#EEEFF1' },
      },
      fontFamily: { sans: ['Montserrat', 'system-ui', 'sans-serif'] },
      borderRadius: { carte: '24px', champ: '16px' },
      boxShadow: { carte: '0 4px 16px rgba(23,33,64,0.06)' },
    },
  },
  plugins: [],
};

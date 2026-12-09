# Contours vectoriels du mot « IodoSafe » (Montserrat SemiBold, crénage GPOS appliqué) : écrit mot-iodosafe.json.
import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

police = TTFont(sys.argv[1])
cmap, glyphs, hmtx = police.getBestCmap(), police.getGlyphSet(), police['hmtx']
upm = police['head'].unitsPerEm

def crenage(g1, g2):
    # Paires de crénage (PairPos format 1 et 2) des tables GPOS.
    total = 0
    for lookup in police['GPOS'].table.LookupList.Lookup:
        if lookup.LookupType not in (2, 9):
            continue
        for st in lookup.SubTable:
            if lookup.LookupType == 9:
                st = st.ExtSubTable
            if st.LookupType != 2 or g1 not in st.Coverage.glyphs:
                continue
            if st.Format == 1:
                for pvr in st.PairSet[st.Coverage.glyphs.index(g1)].PairValueRecord:
                    if pvr.SecondGlyph == g2 and pvr.Value1 and getattr(pvr.Value1, 'XAdvance', 0):
                        total += pvr.Value1.XAdvance
            else:
                c1 = st.ClassDef1.classDefs.get(g1, 0)
                c2 = st.ClassDef2.classDefs.get(g2, 0)
                v = st.Class1Record[c1].Class2Record[c2].Value1
                if v and getattr(v, 'XAdvance', 0):
                    total += v.XAdvance
    return total

mot = 'IodoSafe'
noms = [cmap[ord(c)] for c in mot]
x, chemins = 0, []
for i, n in enumerate(noms):
    pen = SVGPathPen(glyphs)
    glyphs[n].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
    chemins.append(pen.getCommands())
    x += hmtx[n][0] + (crenage(n, noms[i + 1]) if i + 1 < len(noms) else 0)
os2 = police['OS/2']
json.dump({'upm': upm, 'avance': x, 'capHeight': os2.sCapHeight, 'xHeight': os2.sxHeight,
           'ascender': police['hhea'].ascent, 'descender': police['hhea'].descent, 'd': ' '.join(chemins)},
          open(sys.argv[2], 'w'))
print('avance', x, 'cap', os2.sCapHeight)

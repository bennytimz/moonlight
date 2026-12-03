"""Subset Moonlight's fonts to the characters the app uses.

Web: variable woff2 (Fraunces roman + italic, Figtree). Server OG: static TTF instances.
Run: python scripts/fonts.py   (needs fonttools + brotli; sources in fonts-src/)
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
from io import BytesIO

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'fonts-src'
WEB = ROOT / 'public' / 'fonts'
SRV = ROOT / 'netlify' / 'server' / 'assets'
WEB.mkdir(parents=True, exist_ok=True)
SRV.mkdir(parents=True, exist_ok=True)

# Basic Latin, Latin-1, Yoruba tone marks and underdots, Danish letters, typographic punctuation.
UNICODES = (
    list(range(0x20, 0x7F))
    + list(range(0xA0, 0x100))
    + [0x0300, 0x0301, 0x0304, 0x0323, 0x1ECC, 0x1ECD, 0x1EB8, 0x1EB9, 0x1E62, 0x1E63, 0x1EB9, 0x0144, 0x01F9, 0x0143, 0x01F8]
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x2190, 0x2192, 0x2212, 0x00D7, 0x2009, 0x202F, 0x2116]
)


def sub(font: TTFont, out: Path, flavor: str | None, features=('kern', 'liga', 'tnum', 'lnum', 'pnum', 'ccmp', 'mark', 'mkmk', 'locl')):
    buf = BytesIO()
    font.save(buf)
    buf.seek(0)
    font = TTFont(buf)
    opts = subset.Options()
    opts.layout_features = list(features)
    opts.flavor = flavor
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6]
    opts.notdef_outline = True
    opts.hinting = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=UNICODES)
    s.subset(font)
    font.flavor = flavor
    font.save(out)
    print(out.name, out.stat().st_size)


def add_yoruba(t: TTFont):
    """Make Yoruba render properly in a face that lacks it.

    1. Underdot letters (ọ ẹ ṣ and capitals) are built as composites (base + dot)
       where the font has none (Figtree has none at all).
    2. A tone mark on an underdotted vowel (ọ́ ọ̀ ẹ́ ẹ̀, in either case) is swapped by a
       ``ccmp`` ligature for a composite of the accented letter plus the dot, because
       neither face positions marks on those letters.
    """
    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
    from fontTools.otlLib import builder as otl
    from fontTools.ttLib.tables import otTables as ot
    from fontTools.pens.boundsPen import BoundsPen
    cmap = t.getBestCmap()
    glyf, hmtx = t['glyf'], t['hmtx']
    upm = t['head'].unitsPerEm
    gs = t.getGlyphSet()
    def bounds(name):
        pen = BoundsPen(gs)
        gs[name].draw(pen)
        return pen.bounds or (0, 0, 0, 0)
    # the dot: the font's own combining dot below, the one inside its ọ, or a full stop
    if 0x323 in cmap:
        dot = cmap[0x323]
    elif 0x1ECD in cmap and glyf[cmap[0x1ECD]].isComposite():
        dot = glyf[cmap[0x1ECD]].components[1].glyphName
    else:
        dot = cmap[0x2E]
    dx0, dy0, dx1, dy1 = bounds(dot)
    new = []
    def make(name, parts, adv_of):
        g = Glyph()
        g.numberOfContours = -1
        g.components = []
        for gn, x, y in parts:
            c = GlyphComponent()
            c.glyphName, c.x, c.y, c.flags = gn, int(round(x)), int(round(y)), 0
            g.components.append(c)
        glyf.glyphs[name] = g
        hmtx[name] = hmtx[adv_of]
        new.append(name)
        if 'gvar' in t:
            t['gvar'].variations[name] = []
        return name
    def dot_under(base):
        x0, y0, x1, y1 = bounds(base)
        return ((x0 + x1) / 2 - (dx0 + dx1) / 2, min(0, y0) - dy1 - 0.06 * upm)
    def add_cmap(u, name):
        for st in t['cmap'].tables:
            if st.isUnicode():
                st.cmap[u] = name
    dotted = {}
    for u, base_u in [(0x1ECC, 0x4F), (0x1ECD, 0x6F), (0x1EB8, 0x45), (0x1EB9, 0x65), (0x1E62, 0x53), (0x1E63, 0x73)]:
        if u in cmap:
            dotted[u] = cmap[u]
            continue
        base = cmap[base_u]
        x, y = dot_under(base)
        dotted[u] = make(f'uni{u:04X}', [(base, 0, 0), (dot, x, y)], base)
        add_cmap(u, dotted[u])
    ligs = {}
    for u, base_u, accented in [(0x1ECD, 0x6F, 0xF2), (0x1ECD, 0x6F, 0xF3), (0x1EB9, 0x65, 0xE8), (0x1EB9, 0x65, 0xE9),
                                (0x1ECC, 0x4F, 0xD2), (0x1ECC, 0x4F, 0xD3), (0x1EB8, 0x45, 0xC8), (0x1EB8, 0x45, 0xC9)]:
        mark = 0x300 if accented in (0xF2, 0xE8, 0xD2, 0xC8) else 0x301
        if mark not in cmap or accented not in cmap:
            continue
        x, y = dot_under(cmap[base_u])
        name = make(f'{dotted[u]}_{cmap[mark]}.yo', [(cmap[accented], 0, 0), (dot, x, y)], cmap[accented])
        ligs[(dotted[u], cmap[mark])] = name
    order = list(t.getGlyphOrder()) + [n for n in new if n not in t.getGlyphOrder()]
    t.setGlyphOrder(order)
    glyf.glyphOrder = order
    t['maxp'].numGlyphs = len(order)
    if not ligs:
        return
    gsub = t['GSUB'].table
    gsub.LookupList.Lookup.append(otl.buildLookup([otl.buildLigatureSubstSubtable(ligs)]))
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    li = len(gsub.LookupList.Lookup) - 1
    recs = gsub.FeatureList.FeatureRecord
    existing = [r for r in recs if r.FeatureTag == 'ccmp']
    if existing:
        # shapers use only the first matching record per language system: extend the font's own ccmp
        for r in existing:
            r.Feature.LookupListIndex = sorted(set(r.Feature.LookupListIndex) | {li})
            r.Feature.LookupCount = len(r.Feature.LookupListIndex)
        return
    fr = ot.FeatureRecord()
    fr.FeatureTag = 'ccmp'
    fr.Feature = ot.Feature()
    fr.Feature.FeatureParams = None
    fr.Feature.LookupListIndex = [li]
    fr.Feature.LookupCount = 1
    at = next((i for i, r in enumerate(recs) if r.FeatureTag > 'ccmp'), len(recs))
    recs.insert(at, fr)
    gsub.FeatureList.FeatureCount = len(recs)
    shift = lambda i: i + 1 if i >= at else i
    for sr in gsub.ScriptList.ScriptRecord:
        for ls in [sr.Script.DefaultLangSys] + [l.LangSys for l in sr.Script.LangSysRecord]:
            if ls is None:
                continue
            ls.FeatureIndex = sorted([shift(i) for i in ls.FeatureIndex] + [at])
            ls.FeatureCount = len(ls.FeatureIndex)
            if getattr(ls, 'ReqFeatureIndex', 0xFFFF) != 0xFFFF:
                ls.ReqFeatureIndex = shift(ls.ReqFeatureIndex)
    if getattr(gsub, 'FeatureVariations', None):
        for r in gsub.FeatureVariations.FeatureVariationRecord:
            for ts in r.FeatureTableSubstitution.SubstitutionRecord:
                ts.FeatureIndex = shift(ts.FeatureIndex)


def web():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces.woff2', {'SOFT': 50, 'WONK': 0, 'wght': (400, 700), 'opsz': (24, 144)}),
        ('Fraunces-Italic.ttf', 'fraunces-italic.woff2', {'SOFT': 100, 'WONK': 1, 'wght': (300, 500), 'opsz': (24, 72)}),
        ('Figtree.ttf', 'figtree.woff2', {'wght': (400, 800)}),
    ]:
        f = TTFont(SRC / src)
        add_yoruba(f)
        f = instancer.instantiateVariableFont(f, pins)
        sub(f, WEB / name, 'woff2')


def server():
    for src, name, pins in [
        ('Fraunces.ttf', 'fraunces-600.ttf', {'SOFT': 50, 'WONK': 0, 'wght': 600, 'opsz': 96}),
        ('Fraunces-Italic.ttf', 'fraunces-italic-400.ttf', {'SOFT': 100, 'WONK': 1, 'wght': 400, 'opsz': 48}),
        ('Figtree.ttf', 'figtree-600.ttf', {'wght': 600}),
    ]:
        f = TTFont(SRC / src)
        add_yoruba(f)
        f = instancer.instantiateVariableFont(f, pins)
        fam = 'Figtree' if src.startswith('Figtree') else 'Fraunces'
        style = 'Italic' if 'Italic' in src else 'Regular'
        nm = f['name']
        for rec in list(nm.names):
            if rec.nameID in (16, 17, 21, 22):
                nm.removeNames(nameID=rec.nameID)
        nm.setName(fam, 1, 3, 1, 0x409)
        nm.setName(style, 2, 3, 1, 0x409)
        nm.setName(f'{fam} {style}'.replace(' Regular', ''), 4, 3, 1, 0x409)
        nm.setName(f'{fam}-{style}', 6, 3, 1, 0x409)
        sub(f, SRV / name, None)


if __name__ == '__main__':
    web()
    server()

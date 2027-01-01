"""La page qui compare les quatre peuples : blender -b -P scripts/page_peuples.py  → dist-peuples/"""
import base64, os, sys
R = 'C:/Users/lotha/essai-graphismes/'
sys.path.insert(0, R + 'scripts')
from commun import lire, ecrire
from images_cite_outils import fondu, reduire
P = [('humain', 'Humains'), ('elfe', 'Elfes'), ('nain', 'Nains'), ('orc', 'Orcs')]
M = [('chateau', 'Château', 259), ('forge', 'Forge', 186), ('ferme', 'Ferme', 186), ('caserne', 'Caserne', 186)]
# Les noms : humains, elfes, nains, orcs
NOMS = [
    ('Château', 'Arbre-Palais', 'Bastion de la montagne', 'Forteresse des crocs'),
    ('Ferme', 'Verger de lune', 'Champignonnière', 'Enclos à sangliers'),
    ('Scierie', 'Maison du bois-chanté', 'Scierie à vapeur', 'Fendoir'),
    ('Carrière', 'Jardin des pierres', 'Front de taille', 'Casse-cailloux'),
    ('Mine d’or', 'Ruisseau d’or', 'Filon profond', 'Trou à or'),
    ('Puits de mana', 'Source d’étoiles', 'Puits runique', 'Chaudron de mana'),
    ('Caserne', 'Cour des lames', 'Salle des haches', 'Fosse de guerre'),
    ('Académie', 'Bibliothèque des feuilles', 'Salle des plans', 'Hutte des anciens'),
    ('Tour des mages', 'Flèche des étoiles', 'Tour des runes', 'Totem des esprits'),
    ('Remparts', 'Ronces gardiennes', 'Murailles de granit', 'Palissade d’os'),
    ('Aire du dragon', 'Nid du dragon', 'Antre du dragon', 'Perchoir du dragon'),
    ('Entrepôt', 'Celliers-racines', 'Chambre forte', 'Cache à butin'),
    ('Hôpital', 'Jardin de guérison', 'Bains de vapeur', 'Hutte du guérisseur'),
    ('Maison de la guilde', 'Cercle des alliances', 'Taverne de la guilde', 'Feu des clans'),
    ('Relais des éclaireurs', 'Guet des cimes', 'Vigie des crêtes', 'Tanière des pisteurs'),
    ('Forge', 'Forge de lune', 'Forge profonde', 'Fournaise'),
]
D = R + 'dist-peuples/'; os.makedirs(D, exist_ok=True)
def img(m, p):
    f = 'carte/chateau1' if (m, p) == ('chateau', 'humain') else f'cite/{m}' if p == 'humain' else f'cite/{m}_{p}'
    o = f'{D}{m}-{p}.webp'; ecrire(o, reduire(fondu(lire(f'{R}rendus/{f}.png')), 560), 'WEBP', 86)
    return 'data:image/webp;base64,' + base64.b64encode(open(o, 'rb').read()).decode()
nom = lambda m, i: next(n for n in NOMS if n[0] == m)[i]
cartes = ''.join(f'<h2>{t}</h2><div class="g">' + ''.join(f'<figure><div class="s"><img src="{img(f, p)}" alt="" style="width:{100 if c > 200 else 108}%;{"" if c > 200 else "flex:none;margin-top:-6%"}"></div><figcaption><b>{nom(t, i)}</b><span>{q}</span></figcaption></figure>' for i, (p, q) in enumerate(P)) + '</div>' for f, t, c in M)
table = ''.join('<tr>' + ''.join(f'<{"th scope=row" if i == 0 else "td"} data-p="{P[i][1]}">{n}</{"th" if i == 0 else "td"}>' for i, n in enumerate(l)) + '</tr>' for l in NOMS)
h = f'''<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Les bâtiments des quatre peuples</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#161a2b;color:#efe6cf;font:16px/1.45 system-ui,sans-serif;padding:20px 16px 48px}}main{{max-width:1180px;margin:auto}}h1{{font:700 28px/1.2 Georgia,serif;margin:0 0 6px}}h2{{font:700 21px/1.2 Georgia,serif;margin:30px 0 10px}}p{{margin:0;color:#c9c3b4;max-width:64ch}}
.g{{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}}figure{{margin:0;border:1px solid #39415f;border-radius:10px;overflow:hidden;background:#1f2540}}.s{{aspect-ratio:1;overflow:hidden;display:flex;align-items:center;justify-content:center;background:radial-gradient(#57783f,#3f5d33)}}.s img{{display:block;height:auto}}
figcaption{{padding:9px 12px 11px}}figcaption b{{display:block;line-height:1.25}}figcaption span{{color:#c9c3b4;font-size:14px}}
table{{width:100%;border-collapse:collapse;font-size:15px}}th,td{{text-align:left;padding:9px 10px;border-bottom:1px solid #39415f;font-weight:400}}thead th{{color:#d9ab49;font-weight:600}}tbody th{{font-weight:600}}
@media(max-width:760px){{.g{{grid-template-columns:repeat(2,minmax(0,1fr))}}thead{{display:none}}tr{{display:grid;grid-template-columns:1fr 1fr;padding:10px 0;border-bottom:1px solid #39415f}}th,td{{border:0;padding:3px 4px}}tbody th{{grid-column:1/-1;font-size:17px}}td::before{{content:attr(data-p);display:block;color:#a9a493;font-size:13px}}}}
</style></head><body><main><h1>Les bâtiments des quatre peuples</h1><p>Un premier essai, à juger avant de dessiner les autres. Dans chaque rangée, les quatre bâtiments ont le même rôle et la même échelle.</p>{cartes}
<h2>Les noms proposés</h2><p>Le rôle du bâtiment resterait écrit sous son nom, pour qu’on le reconnaisse toujours : « Fosse de guerre », puis « Caserne ».</p><table><thead><tr>{''.join(f'<th scope=col>{q}</th>' for _, q in P)}</tr></thead><tbody>{table}</tbody></table></main></body></html>'''
open(D + 'index.html', 'w', encoding='utf8').write(h); print('PAGE', len(h))

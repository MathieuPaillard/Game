"""Où se posent le bâtiment et ses ouvriers, en part du côté de l'image, d'après les modèles : la table de buildingPictures.ts."""
import math, re
R = 'C:/Users/lotha/essai-graphismes/scripts/'
s = open(R + 'chantier.py', encoding='utf8').read()
PLANS = eval(s[s.index('PLANS = {') + 8:s.index('B_FINI = ')])
b = open(R + 'batiments.py', encoding='utf8').read()
IDS = dict(chateau='castle', ferme='farm', scierie='sawmill', carriere='quarry', mine='goldMine', puits='manaWell', caserne='barracks', academie='academy', tour_mages='mageTower', remparts='walls', aire='dragonRoost', entrepot='warehouse', hopital='hospital', guilde='guildHall', relais='scoutRelay', forge='forge')
C, S = math.cos(math.radians(25)), math.sin(math.radians(25))
for nom, i in IDS.items():
    d = dict(taille=6.4, centre_z=1.15, angle=-20)
    if nom == 'forge': pass
    elif nom == 'chateau': d.update(taille=7.9, centre_z=2.1)
    else:
        corps = b[b.index(f'\ndef {nom}('):]; a = re.search(r'return fini\((.*?)\)', corps).group(1)
        d.update(eval(f'dict({a})'))
    t, c, w = d['taille'], d['centre_z'], math.radians(d['angle'])
    def vue(x, y, z):
        X, Y = x * math.cos(w) - y * math.sin(w), x * math.sin(w) + y * math.cos(w)
        return [round(.5 + X / t, 3), round(.5 - ((z - c) * C + Y * S) / t, 3)]
    p = PLANS[nom]; x0, x1, y = p['devant']; l, m = x1 - x0, (x0 + x1) / 2
    et = []
    for e in range(4):
        h = (0.78, 1.56, 2.34, 2.34)[e] * p['haut'] / 2.3; n = max(1, round(h / .78))
        haut = vue(m - l * .24, y - .2, n * .78 + .03)
        bas = vue(m + l * .22, y - .2, (n - 1) * .78 + .03) if n > 1 else vue(x1 - .1, y - .95, 0)
        et.append([haut, bas])
    sol = vue(0, 0, 0)
    print(f"  {i}: {{ nom: '{nom}', cote: {t}, sol: {sol[1]}, postes: {et}, allee: {[vue(x0 - .1, y - 1.3, 0)[0], vue(x1 + .2, y - 1.3, 0)[0], vue(m, y - 1.35, 0)[1]]} }},")

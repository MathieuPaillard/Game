p='C:/Users/lotha/essai-graphismes/scripts/chantier.py'; s=open(p,encoding='utf8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("    'chateau': dict(devant","    'forge': dict(devant=(-1.8, 0.3, -0.5), cote=None, haut=2.2, tas=(-1.5, -1.5)),\n    'chateau': dict(devant")
r("            if peuple:  # ni","            if peuple or nom == 'forge':  # ni")
r("        if peuple and etape < 2:","        if (peuple or nom == 'forge') and etape < 2:")
r("    if nom == 'chateau':  # il vient","""    if nom == 'forge':  # celle des humains est avec celles des autres peuples
        import peuples as P

        P.fini = fini
        try:
            return P.forge()
        finally:
            P.fini = B_FINI
    if nom == 'chateau':  # il vient""")
open(p,'w',encoding='utf8',newline='\n').write(s)
p='C:/Users/lotha/essai-graphismes/scripts/places_ouvriers.py'; s=open(p,encoding='utf8').read()
r("relais='scoutRelay')","relais='scoutRelay', forge='forge')")
r("    if nom == 'chateau': d","    if nom == 'forge': pass\n    elif nom == 'chateau': d")
open(p,'w',encoding='utf8',newline='\n').write(s)

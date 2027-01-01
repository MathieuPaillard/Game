s=open('C:/Users/lotha/essai-graphismes/scripts/planche_echelle.py',encoding='utf8').read()
i=s.index('<h2>Avant'); j=s.index('"""\nopen('); s=s[:i]+"<h2>Les rangs II à V des huit autres troupes, à la même échelle</h2><div class=g>{rang(B,[f'{a}{i}' for l in (('paladin','pretre'),('arbaletrier','runiste'),('chevaucheur','chaman_orc'),('druide','arcaniste')) for a in l for i in (2,3,4,5)],132,168)}</div>"+s[j:]
exec(s.replace('1200,730','1200,760'))

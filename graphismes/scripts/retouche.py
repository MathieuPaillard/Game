p='C:/Users/lotha/essai-graphismes/scripts/rangs2.py'; s=open(p,encoding='utf8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
r("(0.62 * s, -0.58, 0.45), (0.7 * s, -0.6, 0.06)","(0.62 * s, -0.48, 0.45), (0.7 * s, -0.34, 0.06)")
r("(0.5 * s, -0.58, 0.4), (0.56 * s, -0.6, 0.06)","(0.5 * s, -0.48, 0.4), (0.56 * s, -0.34, 0.06)")
r("k.tour((0.64 * s, -0.58, 0.01), [(0.26, 0), (0.24, 0.035)","k.tour((0.66 * s, -0.3, 0.01), [(0.24, 0), (0.22, 0.035)")
r("k.baton(a, b, 0.018, 0.018, m, 5)","k.baton(a, b, 0.036, 0.036, m, 6)")
r("(0.055, 0.012), l if s > 0","(0.055, 0.03), l if s > 0")
i=s.index("        for i in range(3):  # des pans de lumière"); j=s.index("    halo(",i); s=s[:i]+s[j:]
open(p,'w',encoding='utf8',newline='\n').write(s)

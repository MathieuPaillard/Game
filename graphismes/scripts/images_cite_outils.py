import numpy as np
def reduire(a, t):
    """Réduction par moyenne de surface, en alpha prémultiplié."""
    p = a.astype(np.float64); p[..., :3] *= p[..., 3:]; n = len(a); e = np.linspace(0, n, t + 1)
    def axe(x):
        c = np.concatenate([np.zeros((1, *x.shape[1:])), np.cumsum(x, 0)]); i = np.floor(e).astype(int).clip(0, n - 1)
        return np.diff(c[i] + (c[i + 1] - c[i]) * (e - i)[:, None, None], axis=0) / (n / t)
    p = axe(axe(p).swapaxes(0, 1)).swapaxes(0, 1)
    p[..., :3] /= np.maximum(p[..., 3:], 1e-4); return p.clip(0, 1)
def fondu(a):
    """L'ombre s'efface avant le bord droit, au lieu d'être coupée net."""
    import numpy as np
    w = a.shape[1]; r = np.clip((w - 2 - np.arange(w)) / (w * 0.13), 0, 1)[None, :]
    o = a[..., 3] < 0.6
    a[..., 3] = np.where(o, a[..., 3] * r, a[..., 3]); return a

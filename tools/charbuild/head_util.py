import numpy as np
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
gs = lambda x, s: np.exp(-(x/s)**2)

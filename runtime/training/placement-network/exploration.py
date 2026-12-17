"""Opt-in, reproducible teacher exploration; ordinary inference remains eval-only."""
from contextlib import contextmanager
import torch

@contextmanager
def teacher_exploration(models, config=None):
    config=config or {}
    p=float(config.get('dropout',0))
    if not 0 <= p <= .3:
        raise ValueError('Teacher dropout outside [0,.3]')
    saved=[(m,m.training,m.dropout) for m in models if m is not None]
    try:
        # Forking restores RNG state, preventing exploratory calls from changing
        # subsequent deterministic inference. Dropout masks differ across heads.
        with torch.random.fork_rng(devices=[]):
            torch.manual_seed(int(config.get('seed',0)))
            for m,_,_ in saved:
                m.dropout=p
                m.train(p>0)
            yield
    finally:
        for m,training,dropout in saved:
            m.dropout=dropout
            m.train(training)

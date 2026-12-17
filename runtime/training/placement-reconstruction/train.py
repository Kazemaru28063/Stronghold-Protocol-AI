# Runtime inference definitions from the V1 planner.
import argparse, copy, gzip, json, math, time

from pathlib import Path

import numpy as np

import torch

from torch import nn

from scipy.optimize import linear_sum_assignment

ROOT = Path(__file__).resolve().parent / 'results'

torch.set_num_threads(2)

torch.set_num_interop_threads(1)

def assignment(b, logits):
    scores=np.full((b['N'],b['T']),-1e9);arg=np.full((b['N'],b['T']),-1,int)
    for i,cc in enumerate(b['choices']):
        for j in range(len(cc)):
            t=b['tile'][i,j]
            if logits[i,j]>scores[i,t]:scores[i,t]=logits[i,j];arg[i,t]=j
    r,c=linear_sum_assignment(-scores)
    assert len(r)==b['N'] and np.all(arg[r,c]>=0)
    q=arg[r,c];assert len(set(b['tile'][np.arange(b['N']),q]))==b['N']
    return q

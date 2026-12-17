# Runtime inference definitions from the V1 planner.
import sys, json, gzip, copy, math, time, argparse

from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent.parent))

import numpy as np

import torch

from torch import nn

from planner import Planner, row_input, normalization, pack, signed_log

DEST=Path(__file__).resolve().parent/'results'

class MultiPlanner(Planner):
    def __init__(self,dims,width=48,modes=4):
        super().__init__(dims,width,False)
        self.modes=modes
        self.condition=nn.Embedding(modes,width)
        self.modulate=nn.Sequential(nn.Conv2d(width,width,3,padding=1),nn.SiLU())
        nn.init.normal_(self.condition.weight,std=.1)

    def forward(self,x,u,glob,p,v,bm,bg,mask,mode_indices=None):
        h=self.units(u);adj=p/torch.clamp(p.abs().sum(-1,keepdim=True),min=1)
        rev=p.transpose(-1,-2);rev=rev/torch.clamp(rev.abs().sum(-1,keepdim=True),min=1)
        msg=torch.cat([torch.einsum('brij,bjh->birh',a,h).flatten(2) for a in [adj,rev]],-1)
        h=h+self.messages(msg);a,_=self.attention(h,h,h,key_padding_mask=~v,need_weights=False);h=h+a
        pooled=(h*v[...,None]).sum(1)/v.sum(1,keepdim=True);g=self.global_net(torch.cat([glob,pooled],-1))
        z=self.grid_net(self.grid_in(x)+g[:,:,None,None])
        ids=list(range(self.modes)) if mode_indices is None else mode_indices
        B,C,H,W=z.shape;K=len(ids);N=h.shape[1]
        modes=self.condition(torch.tensor(ids));zz=self.modulate((z[:,None]+modes[None,:,:,None,None]).reshape(B*K,C,H,W))
        maps=bm[:,None]+self.map_head(zz).reshape(B,K,12,H,W)
        zg=(zz.reshape(B,K,C,H,W)*mask[:,None]).sum((-1,-2))/mask.sum((-1,-2))[:,None]
        hg=h[:,None].expand(-1,K,-1,-1);gg=g[:,None]+modes[None]
        pair=torch.cat([hg[:,:,:,None].expand(-1,-1,-1,N,-1),hg[:,:,None].expand(-1,-1,N,-1,-1),gg[:,:,None,None].expand(-1,-1,N,N,-1),zg[:,:,None,None].expand(-1,-1,N,N,-1),p.permute(0,2,3,1)[:,None].expand(-1,K,-1,-1,-1),bg.permute(0,2,3,1)[:,None].expand(-1,K,-1,-1,-1)],-1)
        graph=bg[:,None]+self.graph_head(pair).permute(0,1,4,2,3)
        offdiag=(~torch.eye(N,dtype=torch.bool))[None,None,None]*v[:,None,None,:,None]*v[:,None,None,None,:]
        return maps,graph*offdiag

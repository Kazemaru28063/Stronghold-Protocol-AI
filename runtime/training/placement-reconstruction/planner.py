# Runtime inference definitions from the V1 planner.
import copy, gzip, json, math, time

from pathlib import Path

import numpy as np

import torch

from torch import nn

from train import ROOT  # fixes CPU threads to two; never starts a battle

DEST = ROOT / 'planner'

def signed_log(x):
    a = np.asarray(x, np.float32)
    return np.sign(a)*np.log1p(np.abs(a))

def row_input(x):
    keys = {'version','H','W','grid','unit','global','potential','baselineMaps','baselineGraph'}
    assert set(x) in (keys, keys | {'decisionContext'})
    return dict(decisionContext=x.get('decisionContext', {}),grid=np.asarray(x['grid'],np.float32).reshape(-1,x['H'],x['W']),
                unit=np.asarray(x['unit'],np.float32),glob=np.asarray(x['global'],np.float32),
                potential=np.asarray(x['potential'],np.float32),
                bm=signed_log(x['baselineMaps']).reshape(12,x['H'],x['W']),
                bg=signed_log(x['baselineGraph']))

def normalization(rows):
    tr=[r for r in rows if r['split']=='train']; norm={}
    for key in ['grid','unit','glob']:
        a=np.concatenate([r[key].reshape(r[key].shape[0],-1).T if key=='grid' else r[key][None] if key=='glob' else r[key] for r in tr],0)
        norm[key]=(a.mean(0),np.maximum(.15,a.std(0)))
    targets=np.concatenate([r['tm'].reshape(12,-1).T for r in tr]); norm['targetScale']=np.maximum(.15,targets.std(0))
    return norm

def pack(rows,norm,direct=False):
    B=len(rows);N=max(len(r['unit']) for r in rows);H=max(r['grid'].shape[-2] for r in rows);W=max(r['grid'].shape[-1] for r in rows)
    dims=(rows[0]['grid'].shape[0],rows[0]['unit'].shape[1],len(rows[0]['glob']))
    x=np.zeros((B,dims[0],H,W),np.float32);u=np.zeros((B,N,dims[1]),np.float32);v=np.zeros((B,N),bool)
    glob=np.zeros((B,dims[2]),np.float32);p=np.zeros((B,4,N,N),np.float32)
    bm=np.zeros((B,12,H,W),np.float32);bg=np.zeros((B,8,N,N),np.float32)
    tm=np.zeros_like(bm);tg=np.zeros_like(bg);mask=np.zeros((B,1,H,W),np.float32)
    for k,r in enumerate(rows):
        n=len(r['unit']);h,w=r['grid'].shape[-2:];grid=r['grid'].copy()
        if direct: grid[30:42]=0
        x[k,:,:h,:w]=np.clip((grid-norm['grid'][0][:,None,None])/norm['grid'][1][:,None,None],-12,12)
        u[k,:n]=np.clip((r['unit']-norm['unit'][0])/norm['unit'][1],-12,12);v[k,:n]=True
        glob[k]=np.clip((r['glob']-norm['glob'][0])/norm['glob'][1],-12,12);p[k,:,:n,:n]=r['potential']
        if not direct: bm[k,:,:h,:w]=r['bm'];bg[k,:,:n,:n]=r['bg']
        mask[k,:,:h,:w]=1
        if 'tm' in r:tm[k,:,:h,:w]=r['tm'];tg[k,:,:n,:n]=r['tg']
    return [torch.from_numpy(a) for a in [x,u,glob,p,v,bm,bg,mask,tm,tg]]

class Planner(nn.Module):
    def __init__(self,dims,width=48,direct=False):
        super().__init__();self.direct=direct;self.width=width
        self.units=nn.Sequential(nn.Linear(dims[1],width),nn.SiLU(),nn.Linear(width,width))
        self.messages=nn.Linear(width*8,width)
        self.attention=nn.MultiheadAttention(width,4,batch_first=True)
        self.global_net=nn.Sequential(nn.Linear(dims[2]+width,width),nn.SiLU(),nn.Linear(width,width))
        self.grid_in=nn.Conv2d(dims[0],width,3,padding=1)
        self.grid_net=nn.Sequential(nn.SiLU(),nn.Conv2d(width,width,3,padding=1),nn.SiLU(),nn.Conv2d(width,width,3,padding=1),nn.SiLU(),nn.Conv2d(width,width,3,padding=1),nn.SiLU())
        self.map_head=nn.Conv2d(width,12,1)
        self.graph_head=nn.Sequential(nn.Linear(width*4+12,width),nn.SiLU(),nn.Linear(width,8))
        nn.init.zeros_(self.map_head.weight);nn.init.zeros_(self.map_head.bias)
        nn.init.zeros_(self.graph_head[-1].weight);nn.init.zeros_(self.graph_head[-1].bias)
    def forward(self,x,u,glob,p,v,bm,bg,mask):
        h=self.units(u);adj=p/torch.clamp(p.abs().sum(-1,keepdim=True),min=1)
        rev=p.transpose(-1,-2);rev=rev/torch.clamp(rev.abs().sum(-1,keepdim=True),min=1)
        msg=torch.cat([torch.einsum('brij,bjh->birh',a,h).flatten(2) for a in [adj,rev]],-1)
        h=h+self.messages(msg);a,_=self.attention(h,h,h,key_padding_mask=~v,need_weights=False);h=h+a
        pooled=(h*v[...,None]).sum(1)/v.sum(1,keepdim=True);g=self.global_net(torch.cat([glob,pooled],-1))
        z=self.grid_net(self.grid_in(x)+g[:,:,None,None]);maps=bm+self.map_head(z)
        zg=(z*mask).sum((-1,-2))/mask.sum((-1,-2));n=h.shape[1]
        pair=torch.cat([h[:,:,None,:].expand(-1,-1,n,-1),h[:,None,:,:].expand(-1,n,-1,-1),g[:,None,None,:].expand(-1,n,n,-1),zg[:,None,None,:].expand(-1,n,n,-1),p.permute(0,2,3,1),bg.permute(0,2,3,1)],-1)
        graph=bg+self.graph_head(pair).permute(0,3,1,2)
        offdiag=(~torch.eye(n,dtype=torch.bool,device=h.device))[None,None]*v[:,None,:,None]*v[:,None,None,:]
        return maps,graph*offdiag

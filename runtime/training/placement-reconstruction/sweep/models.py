# Runtime inference definitions from the V1 planner.
import sys,json,gzip,copy,time,itertools,argparse

from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent.parent))

sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'multiplan'))

import numpy as np

import torch

from torch import nn

from planner import row_input,normalization,pack,signed_log

from model import MultiPlanner

sys.path.insert(0,str(Path(__file__).resolve().parents[2]))

from decision_identity import BANDS, ROUTES, BAND_INDEX, ROUTE_INDEX

DEST=Path(__file__).resolve().parent/'results'

PERMS=list(itertools.permutations(range(4)))

HEALTH_PRICES=json.loads((Path(__file__).resolve().parents[2]/'value389/reprice453/prices.json').read_bytes())['0.55']

def public_health(context):
    if 'preBattleHp' not in context and 'healthRound' not in context:
        return (0.,0.)  # Historical samples without a pre-battle observation.
    hp,turn=context['preBattleHp'],context['healthRound']
    if type(hp) is not int or type(turn) is not int or not 1<=turn<=len(HEALTH_PRICES):
        raise ValueError('Invalid public placement health or round')
    cost=HEALTH_PRICES[turn-1][min(20,hp)] if hp>0 else 0.
    return max(0,hp)/20.,cost/50.

class DirectPlanner(MultiPlanner):
    def __init__(self,dims,width=48,prior=False,dropout=0,independent_heads=False):
        super().__init__(dims,width,4)
        self.prior=prior;self.dropout=dropout
        self.place=nn.Sequential(nn.Linear(width*7+32+(6 if prior else 0),width),nn.SiLU(),nn.Linear(width,width//2),nn.SiLU(),nn.Linear(width//2,1))
        if prior:nn.init.zeros_(self.place[-1].weight);nn.init.zeros_(self.place[-1].bias)
        if independent_heads:self.split_place_heads()
        self.decision_bias = nn.Embedding(1 + len(BANDS) + len(ROUTES), width, padding_idx=0)
        nn.init.zeros_(self.decision_bias.weight)
        self.health_weight=nn.Parameter(torch.zeros(width,2))

    def _load_from_state_dict(self, state_dict, prefix, *args):
        key = prefix + 'decision_bias.weight'
        if key not in state_dict:
            state_dict[key] = torch.zeros_like(self.decision_bias.weight)
        if prefix+'health_weight' not in state_dict:
            state_dict[prefix+'health_weight']=torch.zeros_like(self.health_weight)
        super()._load_from_state_dict(state_dict, prefix, *args)

    def split_place_heads(self):
        """Exact warm start: retain head embeddings, clone only the small decoder."""
        if hasattr(self,'place_heads'):return
        self.place_heads=nn.ModuleList([copy.deepcopy(self.place) for _ in range(4)])
        del self.place

    def freeze_encoder(self):
        for name,param in self.named_parameters():
            param.requires_grad_(name=='health_weight' or name.startswith(('place.','place_heads.','condition.','decision_bias.')))

    def forward(self,x,u,glob,p,v,bm,bg,mask,attr,cover,tile,valid,decision_ids=None,health=None):
        h=self.units(u);adj=p/torch.clamp(p.abs().sum(-1,keepdim=True),min=1);rev=p.transpose(-1,-2);rev=rev/torch.clamp(rev.abs().sum(-1,keepdim=True),min=1)
        msg=torch.cat([torch.einsum('brij,bjh->birh',a,h).flatten(2) for a in [adj,rev]],-1);h=h+self.messages(msg);att,_=self.attention(h,h,h,key_padding_mask=~v,need_weights=False);h=h+att
        pooled=(h*v[...,None]).sum(1)/v.sum(1,keepdim=True);g=self.global_net(torch.cat([glob,pooled],-1))
        if decision_ids is not None:
            g = g + self.decision_bias(decision_ids).sum(dim=1)
        if health is not None:
            g = g + nn.functional.linear(health,self.health_weight)
        z=self.grid_net(self.grid_in(x)+g[:,:,None,None]).flatten(2).transpose(1,2)
        B,N,P,_=attr.shape;C=h.shape[-1];centers=torch.gather(z[:,None].expand(-1,N,-1,-1),2,tile[...,None].expand(-1,-1,-1,C))
        coverage=torch.einsum('bnpqt,btc->bnpqc',cover,z).flatten(3)
        static=torch.cat([centers,coverage,attr],-1)[:,None].expand(-1,4,-1,-1,-1)
        mode=self.condition.weight[None,:,None,None,:]
        unit=h[:,None,:,None,:].expand(-1,4,-1,P,-1)+mode;global_=g[:,None,None,None,:].expand(-1,4,N,P,-1)+mode
        feat=nn.functional.dropout(torch.cat([unit,global_,static],-1),p=self.dropout,training=self.training)
        lg=(torch.stack([head(feat[:,i]) for i,head in enumerate(self.place_heads)],1) if hasattr(self,'place_heads') else self.place(feat)).squeeze(-1)
        if self.prior:lg=lg+3*attr[:,None,:,:,34]+attr[:,None,:,:,35]
        return lg.masked_fill(~valid[:,None],-1e9)

def direct_pack(rows,args,prior=False):
    B=len(rows);N=args[1].shape[1];H,W=args[0].shape[-2:];P=max(r['bank']['P'] for r in rows)
    attr=np.zeros((B,N,P,32+(6 if prior else 0)),np.float32);cover=np.zeros((B,N,P,4,H*W),np.float32);tile=np.zeros((B,N,P),np.int64);valid=np.zeros((B,N,P),bool)
    for i,r in enumerate(rows):
        b=r['bank'];n,q=b['valid'].shape;h,w=r['grid'].shape[-2:];attr[i,:n,:q,:32]=signed_log(b['attributes']);valid[i,:n,:q]=b['valid']
        if prior:
            by=np.asarray(b['baselineY']);ba=b['attributes'][np.arange(n),by];delta=b['attributes'][:,:,24:26]-ba[:,None,24:26];samecell=(np.abs(delta).sum(-1)<1e-6);samedir=(b['attributes'][:,:,26:30]*ba[:,None,26:30]).sum(-1)
            attr[i,:n,:q,32:]=np.concatenate([delta,samecell[...,None],samedir[...,None],np.abs(delta).sum(-1,keepdims=True),(samecell*samedir)[...,None]],-1)
        tt=b['tile'];tile[i,:n,:q]=(tt//w)*W+tt%w
        cc=b['masks'].reshape(n,q,4,h,w);tmp=np.zeros((n,q,4,H,W),np.float32);tmp[:,:,:,:h,:w]=cc;tmp=tmp.reshape(n,q,4,H*W)
        cover[i,:n,:q]=tmp/np.maximum(tmp.sum(-1,keepdims=True),1)
    decision_ids = []
    health = []
    for row in rows:
        context = row.get('decisionContext') or {}
        health.append(public_health(context))
        route = ROUTE_INDEX.get(context.get('route'), 0)
        decision_ids.append((BAND_INDEX.get(context.get('bandId'), 0), len(BANDS) + route if route else 0))
    return [torch.from_numpy(a) for a in [attr,cover,tile,valid]] + [torch.tensor(decision_ids, dtype=torch.long),torch.tensor(health,dtype=torch.float32)]

"""Persistent inference only. Loads the pinned local checkpoint before READY."""
import sys, json, time, traceback, base64
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'placement-reconstruction'/'sweep'))
import numpy as np
import torch
from models import DirectPlanner, row_input, pack, direct_pack
from train import assignment
from exploration import teacher_exploration

started=time.perf_counter()
ck=torch.load(Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent/'model.pt',weights_only=False)
cfg=ck['config'];assert cfg['kind']=='direct' and not cfg.get('rich') and not cfg.get('prior')
model=DirectPlanner(cfg['dims'],cfg['width'],independent_heads=cfg.get('independentHeads',False));model.load_state_dict(ck['state']);model.eval()
base_model=None
if cfg.get('selfSelectV1',{}).get('gatedOutput'):
    base_ck=torch.load(Path(__file__).resolve().parent/'model.pt',weights_only=False)
    base_model=DirectPlanner(base_ck['config']['dims'],base_ck['config']['width']);base_model.load_state_dict(base_ck['state']);base_model.eval()
print(json.dumps(dict(ready=True,loadMs=(time.perf_counter()-started)*1000)),flush=True)
for line in sys.stdin:
    try:
        start=time.perf_counter();req=json.loads(line);b=req['bank']
        b['masks']=np.frombuffer(base64.b64decode(b.pop('masksF32')),dtype='<f4').reshape(b['N'],b['P'],4,b['T'])
        b['attributes']=np.frombuffer(base64.b64decode(b.pop('attributesF32')),dtype='<f4').reshape(b['N'],b['P'],32)
        b['valid']=np.asarray([[j<len(cc) for j in range(b['P'])] for cc in b['choices']]);idx={k:i for i,k in enumerate(b['keys'])}
        b['tile']=np.zeros((b['N'],b['P']),np.int64)
        for i,choices in enumerate(b['choices']):
            for j,q in enumerate(choices):b['tile'][i,j]=idx[q['key']]
        parsed=time.perf_counter();r=dict(**row_input(req['input']),bank=b)
        if cfg.get('placementHealth') and 'preBattleHp' not in r['decisionContext']:
            raise ValueError('The health-conditioned checkpoint requires public pre-battle health')
        args=pack([r],ck['norm']);extra=direct_pack([r],args)
        prepared=time.perf_counter()
        with torch.no_grad(), teacher_exploration([model,base_model],req.get('exploration')):
            if base_model is not None and not req.get('specialistUnits'):
                logits=base_model(*args[:8],*extra)[0].numpy()
            else:
                logits=model(*args[:8],*extra)[0].numpy()
            if base_model is not None and req.get('specialistUnits'):
                base_logits=base_model(*args[:8],*extra)[0].numpy()
                for i in range(b['N']):
                    if i not in req.get('specialistUnits',[]):logits[:,i]=base_logits[:,i]
        if cfg.get('publicAnchorBias'):
            # Public legal opening, computed inside the same decision budget.
            anchor=np.asarray(b['publicAnchorY'],dtype=np.int64)
            if len(anchor)!=b['N'] or np.any(anchor<0) or not b['valid'][np.arange(b['N']),anchor].all():
                raise ValueError('Incomplete public placement anchor')
            by_unit=np.arange(b['N'])
            anchor_tile=b['tile'][by_unit,anchor]
            same_tile=b['tile']==anchor_tile[:,None]
            exact=np.arange(b['P'])[None,:]==anchor[:,None]
            logits=logits+float(cfg['publicAnchorBias'])*(same_tile+exact.astype(np.float32)*.35)[None,:,:]
        inferred=time.perf_counter();answers=[dict(q=assignment(b,lg).tolist()) for lg in logits]
        print(json.dumps(dict(id=req['id'],answers=answers,timingMs=dict(parse=(parsed-start)*1000,prepare=(prepared-parsed)*1000,network=(inferred-prepared)*1000,decode=(time.perf_counter()-inferred)*1000))),flush=True)
    except Exception:
        print(json.dumps(dict(id=req.get('id') if 'req' in locals() else None,error=traceback.format_exc())),flush=True)

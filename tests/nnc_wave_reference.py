"""Read-only oracle: import the user's original Bringup math, no device access."""
import json
import sys

sys.dont_write_bytecode = True
sys.stdin.reconfigure(encoding='utf-8')
sys.path.insert(0, sys.argv[1])
from wave_features import generate_features
from physical_config import convert_physical
from wave_preview import preview_records, carrier_segments
from wave_editor import resample, draw_segment

result = []
for case in json.load(sys.stdin):
    try:
        args = case['args']
        op = case['op']
        if op == 'lead':
            from lead_settings import calculate
            lead, settings, waves, mask = args
            waves = {int(ch): (w['config'], w['samples']) for ch, w in waves.items()}
            config, estimates, peaks = calculate(lead, settings, waves, mask)
            value = dict(config=config, estimates=estimates, peaks=peaks)
        elif op in ('generate', 'convert'):
            c, data, _ = (generate_features if op == 'generate' else convert_physical)(*args)
            value = dict(config=c, samples=data)
        elif op == 'preview':
            records, timing = preview_records(*args)
            value = dict(records=records, timing=timing)
        elif op == 'carrier':
            value = carrier_segments(*args)
        elif op == 'resample':
            value = resample(*args)
        elif op == 'draw':
            data, first, last = args
            draw_segment(data, first, last)
            value = data
        else:
            raise ValueError(op)
        result.append(dict(ok=True, value=value))
    except (ValueError, TypeError) as exc:
        result.append(dict(ok=False, error=str(exc)))
print(json.dumps(result, ensure_ascii=True, allow_nan=False))

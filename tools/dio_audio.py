"""Render the three original, non-vocal DIO cues used by the public build."""
from math import sin, tau, exp, tanh
from pathlib import Path
from random import Random
from struct import pack
import wave

def render(name, seconds):
    rng = Random(1978)
    rate = 32000
    low = phase = 0
    data = bytearray()
    for i in range(round(rate * seconds)):
        t = i / rate
        noise = rng.uniform(-1, 1)
        low += .24 * (noise - low)
        if name == 'impact':
            phase += tau * (56 + 224 * exp(-t * 74)) / rate
            value = (sin(phase) * exp(-t*19) + noise * exp(-t*155)
                     + low * 1.7 * exp(-t*36) + .25*sin(2*phase)*exp(-t*24))
        else:
            freeze = name == 'freeze'
            u = t / seconds
            phase += tau * (34 + 442 * ((1-u) if freeze else u)**3) / rate
            value = (.31*sin(phase) + .17*sin(phase*1.51) + .5*low)*sin(u*3.14159)
            for hz, amp in [(880,.19),(1320,.14),(1918,.07)]:
                value += sin(tau*hz*t)*amp*exp(-t*6)
            value += .65*sin(tau*68*t)*exp(-t*10)
        value *= min(1,i/28,(seconds-t)*70)
        data.extend(pack('<h', int(25200*tanh(value))))
    out = Path(__file__).resolve().parents[1] / 'assets/audio' / f'dio-{name}.wav'
    with wave.open(str(out), 'wb') as stream:
        stream.setparams((1,2,rate,0,'NONE','not compressed'))
        stream.writeframes(data)

if __name__ == '__main__':
    for cue, length in [('impact',.24),('freeze',.62),('resume',.48)]:
        render(cue,length)


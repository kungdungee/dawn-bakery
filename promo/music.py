"""오르골풍 배경음악 합성 (저작권 걱정 없는 자체 생성 음원). 사용: python3 music.py out.wav 22"""
import sys, wave, struct, math, random
out = sys.argv[1] if len(sys.argv) > 1 else "music.wav"
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 22.0
SR = 44100
N = int(SR * dur)
buf = [0.0] * N
BPM = 96
beat = 60 / BPM

def hz(n):  # MIDI -> Hz
    return 440 * 2 ** ((n - 69) / 12)

def bell(t0, note, vel=0.25, length=1.6):
    f = hz(note)
    s = int(t0 * SR)
    for i in range(int(length * SR)):
        j = s + i
        if j >= N: break
        t = i / SR
        env = math.exp(-t * 3.2) * min(1, t * 400)
        v = (math.sin(2*math.pi*f*t) + 0.35*math.sin(2*math.pi*f*2.01*t)*math.exp(-t*6)
             + 0.15*math.sin(2*math.pi*f*3.98*t)*math.exp(-t*9))
        buf[j] += vel * env * v

def pad(t0, notes, length, vel=0.05):
    s = int(t0 * SR)
    for i in range(int(length * SR)):
        j = s + i
        if j >= N: break
        t = i / SR
        env = min(1, t / 0.4) * min(1, (length - t) / 0.5)
        buf[j] += vel * env * sum(math.sin(2*math.pi*hz(n)*t) for n in notes) / len(notes)

# C - Am - F - G 진행, 4마디 반복
chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]
melody = [  # (박, 음, 길이)
    [(0, 76, 1), (1, 79, .5), (1.5, 77, .5), (2, 76, 1), (3, 72, 1)],
    [(0, 72, 1), (1, 76, .5), (1.5, 74, .5), (2, 72, 1.5), (3.5, 69, .5)],
    [(0, 69, 1), (1, 72, .5), (1.5, 74, .5), (2, 77, 1), (3, 76, 1)],
    [(0, 74, 1.5), (1.5, 71, .5), (2, 67, 1), (3, 74, .5), (3.5, 79, .5)],
]
random.seed(7)
bar = 0
while bar * 4 * beat < dur:
    t = bar * 4 * beat
    c = chords[bar % 4]
    pad(t, [n - 12 for n in c], 4 * beat)
    for k in range(8):  # 아르페지오
        bell(t + k * beat / 2, c[k % 3] + (12 if k >= 4 else 0) - 12, 0.07, 1.0)
    for b, n, l in melody[bar % 4]:
        bell(t + b * beat, n, 0.2, l * beat + 1.0)
    bar += 1

peak = max(abs(x) for x in buf) or 1
fade = int(1.5 * SR)
with wave.open(out, "w") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    frames = bytearray()
    for i, x in enumerate(buf):
        g = min(1, (N - i) / fade) * min(1, i / (0.3 * SR))
        frames += struct.pack("<h", int(x / peak * 0.8 * g * 32767))
    w.writeframes(bytes(frames))
print("wrote", out)

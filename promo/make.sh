#!/usr/bin/env bash
# 새벽 빵집 골목 홍보 쇼츠 한 번에 만들기
#   1) record.js  : 게임을 가짜 시계로 1/30초씩 돌리며 장면별 프레임 녹화
#   2) music.py   : 오르골풍 배경음악 합성 (자체 생성, 저작권 걱정 없음)
#   3) render.js  : compose.html(자막·모션그래픽)에 프레임을 깔고 seek(t)로 캡처 → FFmpeg 인코딩
# 필요: node + playwright(크로미움), python3, ffmpeg
# 사용: ./promo/make.sh [작업폴더] [출력.mp4]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="${1:-$HERE/work}"
OUT="${2:-$HERE/dawn-bakery-shorts.mp4}"
mkdir -p "$WORK"
[ -d "$WORK/frames/bake" ] || node "$HERE/record.js" "$WORK/frames"
python3 "$HERE/music.py" "$WORK/music.wav" 20.2
node "$HERE/render.js" "$WORK" "$OUT" "$WORK/music.wav"

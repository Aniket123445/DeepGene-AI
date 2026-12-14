#!/usr/bin/env bash
# Builds an original soundtrack with FFmpeg only (no samples, no copyrighted music):
# a warm synth pad (Am - F - C - G), a soft pulse, whoosh transitions and low impacts.
set -euo pipefail
cd "$(dirname "$0")/../audio"
DUR=86

chord() { # name f1 f2 f3 f4 f5
  local n=$1; shift; local expr=""
  for f in "$@"; do expr+="0.11*sin(2*PI*$f*t)+0.07*sin(2*PI*$f*1.003*t)+"; done
  # top note pulses gently, like a heartbeat in the data
  expr+="0.05*sin(2*PI*$5*2*t)*pow(0.5+0.5*sin(2*PI*1.0*t),6)"
  ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='$expr':s=48000:d=23" \
    -af "lowpass=f=2200,afade=t=in:d=2,afade=t=out:st=20:d=3" -ac 2 "$n.wav"
}
chord c1 110 164.81 220 261.63 329.63
chord c2 87.31 130.81 174.61 220 261.63
chord c3 130.81 196 261.63 329.63 392
chord c4 110 164.81 220 261.63 329.63
ffmpeg -y -loglevel error -i c1.wav -i c2.wav -i c3.wav -i c4.wav -filter_complex \
  "[0][1]acrossfade=d=2[a];[a][2]acrossfade=d=2[b];[b][3]acrossfade=d=2,aecho=0.8:0.7:120|260:0.3|0.2,atrim=0:$DUR,afade=t=in:d=3,afade=t=out:st=$((DUR-5)):d=5" pad.wav

ffmpeg -y -loglevel error -f lavfi -i "anoisesrc=c=pink:d=1.4:a=0.5" -af "highpass=f=500,lowpass=f=4000,afade=t=in:d=1.0:curve=exp,afade=t=out:st=1.0:d=0.4" -ac 2 whoosh.wav
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.9*sin(2*PI*52*t)*exp(-2.5*t)+0.3*sin(2*PI*104*t)*exp(-4*t)':s=48000:d=2.5" -ac 2 impact.wav
ffmpeg -y -loglevel error -f lavfi -i "aevalsrc='0.25*sin(2*PI*1760*t)*exp(-14*t)':s=48000:d=0.4" -ac 2 tick.wav

# Scene changes at 8, 18, 35, 50, 68 and 78 s: a whoosh lands on each cut.
inputs=(-i pad.wav); filters=""; mix="[0]"; k=1
add() { inputs+=(-i "$1"); filters+="[$k]adelay=$2|$2,volume=$3[s$k];"; mix+="[s$k]"; k=$((k+1)); }
add impact.wav 300 0.9
for cut in 8 18 35 50 68; do add whoosh.wav $((cut*1000-1100)) 0.35; done
add whoosh.wav 76900 0.4; add impact.wav 78000 0.8
for t in 29600 30200 30800 31400; do add tick.wav $t 0.6; done   # metrics counting up
ffmpeg -y -loglevel error "${inputs[@]}" -filter_complex "${filters}${mix}amix=inputs=$k:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 soundtrack.wav
rm -f c?.wav
echo "audio/soundtrack.wav ready"

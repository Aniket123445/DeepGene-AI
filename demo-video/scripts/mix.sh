#!/usr/bin/env bash
# Adds the soundtrack to the silent Remotion render and writes the final MP4.
set -euo pipefail
cd "$(dirname "$0")/.."
ffmpeg -y -loglevel error -i out/video-silent.mp4 -i audio/soundtrack.wav -map 0:v -map 1:a \
  -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart out/DeepGene-AI-demo.mp4
echo "out/DeepGene-AI-demo.mp4 ready"

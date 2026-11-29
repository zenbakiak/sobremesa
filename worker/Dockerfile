# Build from the repo root: docker build -f worker/Dockerfile .
# Multi-arch: docker buildx build --platform linux/arm64,linux/amd64 -f worker/Dockerfile .
FROM node:26.13.1-trixie-slim
# Voice (PRD-09): ffmpeg, and Piper (piper1-gpl, GPL-3.0) as a separate program in its own venv;
# its wheel bundles espeak-ng and has linux arm64 and amd64 builds. Voices download to /models on first use.
# Piper and all its pip dependencies pinned (wheels exist for Debian trixie's Python 3.13 on both architectures).
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3 python3-venv \
  && rm -rf /var/lib/apt/lists/* \
  && python3 -m venv /opt/piper && /opt/piper/bin/pip install --no-cache-dir --only-binary=:all: \
    piper-tts==1.8.0 onnxruntime==1.32.0 numpy==2.5.4 protobuf==7.36.2 flatbuffers==25.12.19 packaging==26.3 \
    pathvalidate==3.3.1
RUN npm install -g pnpm@10.15.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY worker worker
RUN pnpm install --frozen-lockfile --filter @sobremesa/worker...
ENV MODELS_DIR=/models PIPER_BIN=/opt/piper/bin/piper FFMPEG_BIN=ffmpeg
VOLUME /models
CMD ["node", "worker/src/index.ts"]

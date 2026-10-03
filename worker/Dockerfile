# Build from the repo root: docker build -f worker/Dockerfile .
FROM node:26-slim
RUN npm install -g pnpm@10.15.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY worker worker
RUN pnpm install --frozen-lockfile --filter @sobremesa/worker...
ENV MODELS_DIR=/models
VOLUME /models
CMD ["node", "worker/src/index.ts"]

# Build from the repo root: docker build -f apps/web/Dockerfile --build-arg NEXT_PUBLIC_PB_URL=https://api.example.org .
FROM node:26-slim AS build
RUN npm install -g pnpm@10.15.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm install --frozen-lockfile --filter @sobremesa/web...
ARG NEXT_PUBLIC_PB_URL
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_PB_URL=$NEXT_PUBLIC_PB_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @sobremesa/web build

FROM node:26-slim
WORKDIR /app
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static apps/web/.next/static
ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
CMD ["node", "apps/web/server.js"]

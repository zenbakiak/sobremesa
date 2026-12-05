# Build from the repo root: docker build -f apps/sobremesa-app/Dockerfile --build-arg NEXT_PUBLIC_PB_URL=https://api.example.org .
FROM node:26-slim AS build
RUN npm install -g pnpm@10.15.0
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/sobremesa-app apps/sobremesa-app
RUN pnpm install --frozen-lockfile --filter @sobremesa/app...
# NEXT_PUBLIC_* are inlined at build time; NEXT_PUBLIC_PB_URL also sets the allowed image host (next.config.ts).
ARG NEXT_PUBLIC_PB_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_CONTACT_EMAIL
# Analytics (ADR-0015): empty = not loaded. The PostHog key also adds the /ingest rewrites (next.config.ts).
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID
ARG NEXT_PUBLIC_POSTHOG_KEY
ARG NEXT_PUBLIC_POSTHOG_HOST
ENV NEXT_PUBLIC_PB_URL=$NEXT_PUBLIC_PB_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL \
    NEXT_PUBLIC_GA_MEASUREMENT_ID=$NEXT_PUBLIC_GA_MEASUREMENT_ID NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST \
    NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @sobremesa/app build

FROM node:26-slim
WORKDIR /app
COPY --from=build /app/apps/sobremesa-app/.next/standalone ./
COPY --from=build /app/apps/sobremesa-app/.next/static apps/sobremesa-app/.next/static
COPY --from=build /app/apps/sobremesa-app/public apps/sobremesa-app/public
ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
CMD ["node", "apps/sobremesa-app/server.js"]

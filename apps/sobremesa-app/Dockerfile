# Build from the repo root: docker build -f apps/sobremesa-app/Dockerfile --build-arg NEXT_PUBLIC_PB_URL=https://api.example.org .
FROM node:26-slim AS build
# System CA certificates for the PostHog CLI (source maps, below); only in this stage, not in the final image.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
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
# Depth and parallax on the home hero's photos (features/inicio/parallax.ts): "true" = on, anything else = off.
ARG NEXT_PUBLIC_HERO_PARALLAX
ENV NEXT_PUBLIC_PB_URL=$NEXT_PUBLIC_PB_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_CONTACT_EMAIL=$NEXT_PUBLIC_CONTACT_EMAIL \
    NEXT_PUBLIC_GA_MEASUREMENT_ID=$NEXT_PUBLIC_GA_MEASUREMENT_ID NEXT_PUBLIC_POSTHOG_KEY=$NEXT_PUBLIC_POSTHOG_KEY \
    NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST NEXT_PUBLIC_HERO_PARALLAX=$NEXT_PUBLIC_HERO_PARALLAX \
    NEXT_TELEMETRY_DISABLED=1
# Browser source maps for PostHog (docs/analitica.md#source-maps). The CLI's personal key and project id are build
# secrets, never ARGs: they exist only during this RUN and stay out of the image. Without them nothing is generated
# or uploaded; with them a failed upload only warns. Either way no .map is left in .next/static.
# GIT_SHA (the commit, from compose) names the release; empty = no release.
ARG GIT_SHA=
RUN --mount=type=secret,id=posthog_cli_token,env=POSTHOG_CLI_TOKEN \
    --mount=type=secret,id=posthog_cli_env_id,env=POSTHOG_CLI_ENV_ID \
    pnpm --filter @sobremesa/app build && cd apps/sobremesa-app && GIT_SHA=$GIT_SHA node scripts/sourcemaps.ts

FROM node:26-slim
WORKDIR /app
COPY --from=build /app/apps/sobremesa-app/.next/standalone ./
COPY --from=build /app/apps/sobremesa-app/.next/static apps/sobremesa-app/.next/static
COPY --from=build /app/apps/sobremesa-app/public apps/sobremesa-app/public
ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
CMD ["node", "apps/sobremesa-app/server.js"]

# GREYDISP — production container for Google Cloud Run.
# Build and deploy: gcloud run deploy greydisp --source . (see DEPLOY.md)

FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-slim AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* values are fixed into the build.
ARG NEXT_PUBLIC_SITE_URL=https://greydisp.com
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=8080
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# db/schema.sql is read at startup to keep the database schema current.
COPY --from=build --chown=node:node /app/db ./db
USER node
EXPOSE 8080
CMD ["node", "server.js"]

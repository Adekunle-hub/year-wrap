# YearWrapped — render worker container.
# Remotion's headless Chromium needs the same system libraries a desktop
# Chrome install would; this base image already has them.
FROM node:20-bookworm-slim

# Chromium runtime deps for @remotion/renderer's headless browser.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 \
    libpango-1.0-0 libcairo2 fonts-liberation ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

COPY . .

ENV NODE_ENV=production
# BACKEND_BASE_URL / RENDERER_INTERNAL_TOKEN (must match
# services/backend's RENDERER_INTERNAL_TOKEN) are supplied at `docker run` /
# compose time, never baked into the image — see render-worker.ts.

CMD ["npx", "tsx", "render-worker.ts"]

# YearWrapped render worker container.
# Runs anywhere Docker runs: Hugging Face Spaces (free, see DEPLOY-HUGGINGFACE.md),
# a VPS, or docker compose. Nothing here is specific to one host.
FROM node:22-bookworm-slim

# Libraries Remotion's headless Chrome needs on Debian, plus fonts for
# characters our bundled fonts lack (emoji in names and messages).
RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 \
    libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 \
    libpango-1.0-0 libcairo2 fonts-liberation fonts-noto-color-emoji ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face runs containers as user id 1000; the node image's "node" user
# is exactly that, so everything below is owned by and writable for it.
USER node
ENV HOME=/home/node
WORKDIR /home/node/app

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

# Download Remotion's Chrome now, at build time, instead of on the first movie.
RUN npx remotion browser ensure

COPY --chown=node:node . .

ENV NODE_ENV=production
# The status page (see render-worker.ts) listens here; Hugging Face expects 7860.
ENV PORT=7860
EXPOSE 7860

# BACKEND_BASE_URL and RENDERER_INTERNAL_TOKEN (must match the backend's
# RENDERER_INTERNAL_TOKEN) come from the host's secrets, never this image.
CMD ["npx", "tsx", "render-worker.ts"]

FROM node:22-bookworm-slim AS web
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY studio/package.json studio/package-lock.json studio/
RUN cd studio && npm ci
COPY frontend/src/audio frontend/src/audio
COPY studio/src studio/src
RUN cd studio && npm run build

FROM node:22-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends fluidsynth fluid-soundfont-gm musescore-general-soundfont-small timgm6mb-soundfont ffmpeg \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/studio/dist/server.mjs /src/studio/dist/web.mjs /app/
COPY --from=web /src/frontend/dist /app/public
COPY studio/data/mots.tsv.gz studio/data/LICENCE-mots.md /app/
WORKDIR /work
ENTRYPOINT ["node", "/app/server.mjs"]

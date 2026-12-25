FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY studio/package.json studio/package-lock.json studio/
RUN cd studio && npm ci
COPY frontend/src/audio/hum frontend/src/audio/hum
COPY studio/src studio/src
RUN cd studio && npm run build

FROM node:22-bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends fluidsynth fluid-soundfont-gm musescore-general-soundfont-small timgm6mb-soundfont ffmpeg \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /src/studio/dist/server.mjs /app/server.mjs
WORKDIR /work
ENTRYPOINT ["node", "/app/server.mjs"]

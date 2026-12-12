FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY game/package.json game/package-lock.json ./game/
RUN npm ci --prefix game --ignore-scripts --no-audit --no-fund
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY scripts ./scripts
COPY src ./src
COPY test ./test
COPY game ./game
COPY season-store.cjs server.cjs telegram.cjs locker.cjs locker-chat.cjs materials.cjs media.cjs game-bridge.cjs game-assets.cjs ./
RUN npm run build --prefix game
RUN npm run check

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV MEDIA_ROOT=/app/data/academy-media
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server.cjs /app/season-store.cjs ./
COPY --from=build --chown=node:node /app/game/src/season/schema.mjs ./game/src/season/schema.mjs
COPY --from=build --chown=node:node /app/telegram.cjs ./telegram.cjs
COPY --from=build --chown=node:node /app/locker.cjs ./locker.cjs
COPY --from=build --chown=node:node /app/materials.cjs ./materials.cjs
COPY --from=build --chown=node:node /app/media.cjs ./media.cjs
COPY --from=build --chown=node:node /app/locker-chat.cjs ./locker-chat.cjs
COPY --from=build --chown=node:node /app/game-bridge.cjs /app/game-assets.cjs ./
COPY --from=build --chown=node:node /app/game/dist ./game/dist
RUN mkdir -p /app/data/academy-media && chown -R node:node /app/data
USER node
EXPOSE 3000
CMD ["node", "server.cjs"]

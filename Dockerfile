FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY scripts ./scripts
COPY src ./src
COPY test ./test
COPY server.cjs telegram.cjs ./
RUN npm run check

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server.cjs ./server.cjs
COPY --from=build --chown=node:node /app/telegram.cjs ./telegram.cjs
USER node
EXPOSE 3000
CMD ["node", "server.cjs"]

# --- build stage: install ALL deps (incl. native build of better-sqlite3) and compile TS ---
FROM node:20-bookworm-slim AS build
WORKDIR /app

# Build tools so native modules (better-sqlite3) compile. Only needed in this stage.
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Drop dev dependencies in place so we can copy a lean, production-only node_modules.
RUN npm prune --omit=dev

# --- runtime stage: copy compiled output + pruned modules. No toolchain, no recompile. ---
FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./

EXPOSE 3000
CMD ["node", "dist/main"]

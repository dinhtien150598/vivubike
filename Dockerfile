FROM node:22-bookworm

WORKDIR /usr/src/app

COPY package.json package.json

RUN npm install

COPY ./ ./

RUN npm run build

# Apply pending migrations and seed base data before starting the app.
# Seeds are idempotent (safe on every container start). The container may
# crash-loop a few times until Postgres is reachable (restart: always).
# Apply pending migrations and seed base data before starting the app.
# Seeds are idempotent (safe on every container start). The container may
# crash-loop a few times until Postgres is reachable (restart: always).
CMD ["sh", "-c", "npm run migration:run && npm run seed && node dist/main"]
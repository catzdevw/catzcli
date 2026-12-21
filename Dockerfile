FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build

FROM node:20-alpine

WORKDIR /usr/local/lib/catz-harness
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
RUN chmod +x ./dist/cli.js && ln -s /usr/local/lib/catz-harness/dist/cli.js /usr/local/bin/catz

WORKDIR /workspace
ENTRYPOINT ["catz"]
CMD ["--help"]

# ExamForge — Render-ready Docker image
# Node + Python + JDK so the code-runner works in production.
FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 \
    PATH=/usr/lib/jvm/java-17-openjdk-amd64/bin:$PATH

# Install Python + JDK (needed for in-app code execution)
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates \
      python3 \
      openjdk-17-jdk-headless \
      build-essential \
    && rm -rf /var/lib/apt/lists/* \
    && java -version \
    && javac -version \
    && python3 --version \
    && node --version

WORKDIR /app

# Install deps (include devDeps: Next build needs tailwind + turbopack)
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --include=dev

# Copy source
COPY . .

# Dummy DATABASE_URL / DATABASE_URL_UNPOOLED so `prisma generate` succeeds at build time
# (real ones arrive at runtime from Render env vars; db push also runs at start)
ENV DATABASE_URL="postgresql://user:password@localhost:5432/db?sslmode=disable" \
    DATABASE_URL_UNPOOLED="postgresql://user:password@localhost:5432/db?sslmode=disable" \
    NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate && npm run build && npm prune --omit=dev

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

EXPOSE 10000

# Push schema (idempotent with `db push`) then start Next on $PORT
# Render injects $PORT (default 10000) — Next respects it.
CMD ["sh", "-c", "npx prisma db push --accept-data-loss && npx next start"]

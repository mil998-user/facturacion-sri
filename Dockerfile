# ==========================================
# Dockerfile - Frontend (Next.js 16 Production / Dokploy)
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# OpenSSL 3 requerido por Prisma en Alpine Linux
RUN apk add --no-cache openssl libc6-compat

# Instalar dependencias
COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma/
RUN npm ci

# Copiar código fuente y compilar
COPY . .

ARG NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
# Valores dummy solo para tiempo de compilación (en runtime se usan las variables de Dokploy/VPS)
ENV DATABASE_URL="postgresql://postgres:postgres@localhost:5432/facturacion_sri?schema=public"
ENV DIRECT_URL="postgresql://postgres:postgres@localhost:5432/facturacion_sri?schema=public"

RUN npx prisma generate
RUN npm run build
RUN date -u +"%Y-%m-%dT%H:%M:%SZ" > /app/.build-time

# Imagen de producción ligera
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=5005
ENV HOSTNAME=0.0.0.0
ENV TZ=America/Guayaquil
ENV NEXT_TELEMETRY_DISABLED=1

# Instalar OpenSSL 3 (Prisma) y tzdata (zona horaria Ecuador)
RUN apk add --no-cache openssl tzdata

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/.build-time ./.build-time

EXPOSE 5005

CMD ["npm", "start"]

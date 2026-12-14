# ==========================================
# Dockerfile - Backend (Express REST API / Dokploy)
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# OpenSSL 3 requerido por Prisma en Alpine Linux
RUN apk add --no-cache openssl libc6-compat

# Instalar dependencias
COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci

# Copiar código fuente y compilar TypeScript
COPY . .
RUN npx prisma generate
RUN npm run build

# Imagen de producción ligera
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8005
ENV TZ=America/Guayaquil

# Instalar OpenSSL 3 (Prisma) y tzdata (zona horaria Ecuador)
RUN apk add --no-cache openssl tzdata

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

EXPOSE 8005

CMD ["node", "dist/index.js"]

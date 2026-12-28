# Despliegue en Producción (VPS + Docker + Dokploy + PostgreSQL)

Esta guía documenta el flujo oficial de despliegue en producción para **`lojafac.site`** usando **Docker** y **Dokploy** sobre un VPS con **PostgreSQL**.

---

## 1. Requisitos del Servidor
- VPS Linux con **Docker** y **Dokploy** instalados.
- Servicio **PostgreSQL** (gestionado en Dokploy o externo) con base de datos creada.
- Repositorio Git conectado a la rama `main` (`https://github.com/mil998-user/facturacion-sri.git`).

---

## 2. Variables de Entorno Requeridas

Configurar en Dokploy → *Environment*:

```env
# Base de datos PostgreSQL
DATABASE_URL="postgresql://usuario:clave@host:5432/facturacion_sri?schema=public"
DIRECT_URL="postgresql://usuario:clave@host:5432/facturacion_sri?schema=public"

# Seguridad de sesiones HttpOnly (usar cadena aleatoria larga)
SESSION_SECRET="cambia-esta-clave-secreta-larga-en-produccion"

# Correo SMTP (envío automático de facturas y recuperación de contraseña)
SMTP_HOST="smtp.tuproveedor.com"
SMTP_PORT="465"
SMTP_USER="facturacion@tudominio.com"
SMTP_PASS="tu-clave-smtp"
SMTP_FROM="Lojafac <facturacion@tudominio.com>"

# Opcional: URL pública
NEXT_PUBLIC_APP_URL="https://lojafac.site"
```

> **Nota sobre Cloudinary:** Las credenciales de Cloudinary (`Cloud Name`, `API Key`, `API Secret`, `Folder`) se administran directamente desde el panel **Super Admin → Ajustes**, guardándose en `SystemConfig`.

---

## 3. Build y Arranque en Docker

El proyecto incluye `Dockerfile` optimizado para Next.js 16 + Prisma (`linux-musl-openssl-3.0.x`):
1. `npm ci`
2. `npx prisma generate`
3. `npm run build`
4. Inicio del servidor Next.js en producción (`next start`).

---

## 4. Migraciones de Base de Datos

Cuando una nueva versión agrega columnas o tablas:
- Ejecutar el script idempotente [`MIGRACION_PRODUCCION_COMPLETA.sql`](../MIGRACION_PRODUCCION_COMPLETA.sql) sobre la base PostgreSQL de producción, **o**
- Ejecutar `npx prisma db push` dentro del contenedor.

*(Las versiones `v2.5.0` y `v2.6.0` **no requieren cambios de esquema** respecto a `v2.3.0+`.)*

---

## 5. Verificación Post-Despliegue en Vivo

1. **Monitor de versión integrado**: Inicia sesión como Super Admin; el banner superior (`AdminVersionBanner`) consulta `/api/admin/version` y confirma automáticamente si la versión desplegada en el VPS coincide con el último commit de GitHub (`v2.6.0`).
2. **Prueba rápida de salud**:
   - Verificar carga de `/`, `/auth`, `/registro` y `/tienda`.
   - Probar envío de correo en *Admin → Test SMTP*.
   - Emitir una factura de prueba o consultar el Dashboard y **Reportes SRI** en una empresa activa.

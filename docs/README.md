# Documentación Técnica — Lojafac SRI (`v2.6.0`)

Bienvenido al índice central de documentación de **Lojafac**, plataforma SaaS de Facturación Electrónica para el SRI de Ecuador. Toda la documentación está sincronizada con la versión **`v2.6.0`**.

## Índice de Documentos

| Documento | Contenido |
| :--- | :--- |
| **[Visión General (`overview.md`)](./overview.md)** | Arquitectura funcional, roles (Super Admin, Emisor/Empresa, Cajero), flujo SRI y catálogo completo de módulos. |
| **[Especificaciones Técnicas (`especificaciones_tecnicas.md`)](./especificaciones_tecnicas.md)** | Stack, seguridad (`scrypt` + cookies `HttpOnly`), generación de RIDE bajo demanda, PKZIP nativo, Cloudinary y PWA. |
| **[Esquema PostgreSQL (`schema_postgres.md`)](./schema_postgres.md)** | Todos los modelos y relaciones actuales de `prisma/schema.prisma` (13 tablas). |
| **[API y Endpoints (`endpoints.md`)](./endpoints.md)** | Inventario completo de los endpoints internos, administrativos y API pública `/api/v1/*`. |
| **[Despliegue VPS Docker/Dokploy (`despliegue_vps.md`)](./despliegue_vps.md)** | Guía de producción en VPS con Docker, Dokploy, PostgreSQL, variables de entorno y verificación de versión. |
| **[Despliegue Alternativo (`despliegue_neon_vercel.md`)](./despliegue_neon_vercel.md)** | Referencia histórica para despliegues con Neon + Vercel. |
| **[Respaldo y Migración (`descargar_backup.md`)](./descargar_backup.md)** | Exportación e importación de base de datos desde el panel Admin y scripts SQL. |
| **[Historial de Cambios (`CHANGELOG.md`)](./CHANGELOG.md)** | Registro cronológico de mejoras y lanzamientos (`v1.5.0` → `v2.6.0`). |

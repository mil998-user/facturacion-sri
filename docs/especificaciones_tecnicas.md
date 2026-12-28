# Especificaciones Técnicas — Lojafac (`v2.6.0`)

## 1. Arquitectura y Stack
- **Framework**: Next.js 16 (App Router + Turbopack), React 19, TypeScript 5.
- **Estilos**: Tailwind CSS v4 con estética fintech minimalista (`zinc-950`, `zinc-200`, `emerald-700`, `tabular-nums`) y diseño 100% responsivo (barra móvil inferior + PWA instalable).
- **Optimización de carga**: Code-splitting con `next/dynamic` (`ssr: false`) para los módulos pesados (`DashboardTab`, `PosTab`, `ProformasTab`, `SriReportsTab`, `PdfSignerWorkspace`, `TutorialsHub`, `ImportSriInvoicesModal`, `AdminCompanyManageModal`, `ClientEstablishmentsManager`, `ClientPlansAndSignaturePanel`, `AdminPlansAndSignaturesPanel`).
- **Base de Datos**: PostgreSQL + Prisma ORM v6 (`src/generated/client`), con `binaryTargets` configurados para desarrollo local (`native`) y contenedores Alpine/Linux (`linux-musl-openssl-3.0.x`, `rhel-openssl-3.0.x`).

---

## 2. Seguridad y Autenticación (`src/lib/auth.ts`)
- **Hashing de contraseñas**: `crypto.scryptSync` con salt aleatorio por usuario y comparación en tiempo constante (`timingSafeEqual`). Incluye migración transparente desde contraseñas legacy al iniciar sesión.
- **Sesiones**: Cookies `HttpOnly` firmadas con HMAC-SHA256 (`SESSION_SECRET`), cierre explícito vía `/api/auth/logout`.
- **Autorización Admin**: Centralizada en `src/lib/auth.ts` para proteger rutas críticas (`/api/admin/*`, `/api/system-config`, aprobación de pagos y firmas).
- **Recuperación de contraseña**: Flujo de 2 pasos con códigos temporales de expiración corta enviados por SMTP.

---

## 3. Motor Tributario SRI Ecuador
- **Generación XML**: Estándar SRI Factura v1.1.0, clave de acceso de 49 dígitos con dígito verificador Módulo 11.
- **Firma Digital XAdES-BES**: Implementada en Node.js con `node-forge` usando el archivo `.p12` de la empresa.
- **Verificación de Vigencia `.p12` (`src/lib/p12-info.ts`)**: Inspecciona el certificado al cargar perfil o subir firma, calculando días restantes y disparando alertas preventivas (`EXPIRING_SOON` / `EXPIRED`).
- **Web Services SOAP SRI**:
  - Pruebas (`ambiente = 1`): `celcer.sri.gob.ec`
  - Producción (`ambiente = 2`): `cel.sri.gob.ec`
- **Validaciones locales**: Algoritmo de cédula/RUC ecuatoriano (personas naturales, sociedades públicas y privadas) + regla Art. 19 Reglamento de Comprobantes de Venta (límite \$50.00 para Consumidor Final).

---

## 4. Documentos, Reportes y Almacenamiento
- **PDF RIDE bajo demanda**: `pdfkit` genera el PDF RIDE al instante al solicitar `/api/invoices/download-pdf`. No se guarda `pdfRIDE` en PostgreSQL ni en disco, evitando crecimiento descontrolado del almacenamiento.
- **Reportes de Declaraciones SRI (`/api/reports/sri`)**:
  - **Excel Contable (3 hojas)**: Generado en formato SpreadsheetML XML (`.xls`) sin dependencias pesadas.
  - **PDF Tributario**: Generado con `pdfkit` con totales por tarifa, IVA y desglose mensual.
  - **Paquete ZIP de XMLs**: Generado en memoria con `src/lib/zip-builder.ts` (implementación PKZIP pura con `zlib.deflateRawSync` + CRC32, cero dependencias npm adicionales).
- **Firmador de PDFs (`/api/pdf-signer`)**: Soporta firmas simples o múltiples con placeholder ampliado para certificados grandes y texto sin recortes.
- **Cloudinary**: Almacenamiento externo para imágenes de cédulas, comprobantes de pago y logos, configurable dinámicamente desde el panel Admin (`SystemConfig`).

---

## 5. PWA y Rendimiento Móvil
- Manifiesto en [`public/manifest.json`](../public/manifest.json) e ícono vectorial [`public/icon-app.svg`](../public/icon-app.svg).
- Paginación eficiente en Historial SRI (15 registros por página con elipsis inteligente y salto de página) y Dashboard desacoplado (`GET /api/invoices?all=true&summary=true`, `force-dynamic`, `cache: "no-store"`).

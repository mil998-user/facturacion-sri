# Lojafac — Plataforma SaaS de Facturación Electrónica SRI (Ecuador)

**Versión actual:** `v2.6.0` · **Producción:** `https://lojafac.site`

**Lojafac** es una plataforma SaaS multi-empresa para la emisión, firma electrónica (XAdES-BES), autorización ante el **SRI Ecuador** y gestión comercial/tributaria completa, diseñada para personas naturales, RIMPE (Emprendedor / Negocio Popular) y sociedades.

---

## Módulos Principales (`v2.6.0`)

- **Facturación Electrónica SRI**: XML v1.1.0, firma XAdES-BES con certificado `.p12`, envío SOAP a ambientes de **Pruebas (1)** y **Producción (2)**, consulta de autorización, anulación y generación de **PDF RIDE bajo demanda** (sin ocupar almacenamiento en disco/BD).
- **Punto de Venta (POS) Optimizado**: Buscador inteligente de clientes (cédula/RUC/nombre/celular + creación rápida prellenada), filtrado en vivo de productos y soporte para pistola lectora de códigos de barras, formas de pago SRI (Efectivo, Transferencia, Débito, Crédito), calculadora de cambio con billetes rápidos, descuentos por ítem, tickets en espera y atajos (`F2`, `F4`, `F9`).
- **Reportes para Declaraciones SRI**: Reportes **Semestral**, **Mensual**, **Anual** y **Personalizado** con vista previa estilo Formulario 104 / RIMPE y descarga en **Excel Contable (3 hojas)**, **PDF Tributario** y **ZIP de XMLs autorizados**.
- **Proformas / Cotizaciones**: Creación, listado, descarga en PDF y conversión en 1 clic a factura electrónica SRI.
- **Multi-establecimiento y Cajas**: Configuración fiscal independiente por establecimiento (logo, dirección, régimen, secuencial) compartiendo una única firma electrónica `.p12` por RUC, con cajeros delegados por punto de emisión.
- **Planes Dinámicos, Firma Electrónica (1–5 años) y Tienda E-commerce**: Modalidades Pago por Factura, Paquetes de facturas (200/500/etc.), Planes Ilimitados y compra de Firma Electrónica (Natural/Jurídica de 1 a 5 años con 1 año de facturación incluido) con carrito, checkout y carga de cédula/comprobante vía **Cloudinary**.
- **Firmador de Documentos PDF**: Firma electrónica única o múltiple en cualquier página y posición de archivos PDF con vista previa interactiva.
- **Importador Masivo Histórico SRI**: Importación desde reportes PDF, XMLs oficiales o lotes JSON con reparación de comprobantes y enriquecimiento de clientes.
- **Seguridad y Experiencia Móvil**: Hashing `scrypt` con migración transparente, sesiones firmadas con cookies `HttpOnly`, recuperación de contraseña en 2 pasos, alertas automáticas de vencimiento de `.p12`, **PWA instalable**, diseño 100% responsivo y tutoriales guiados interactivos.
- **API Pública REST (`/api/v1/*`)**: Emisión de facturas y consulta de estado mediante `x-api-key` para tiendas e-commerce y ERPs externos.

---

## Stack Tecnológico

- **Frontend / Fullstack**: Next.js 16 (App Router + Turbopack), React 19, TypeScript, Tailwind CSS v4, Lucide Icons.
- **Base de Datos**: PostgreSQL + Prisma ORM v6.
- **Firma y Documentos**: `node-forge` (XAdES-BES + lectura de vigencia `.p12`), `pdfkit` (RIDE, Proformas, Reportes SRI), PKZIP nativo (`zlib` + CRC32).
- **Multimedia y Correo**: Cloudinary (almacenamiento de logos, comprobantes y cédulas), Nodemailer (SMTP).
- **Despliegue**: Docker + Dokploy en VPS con PostgreSQL.

---

## Inicio Rápido (Desarrollo Local)

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno (.env)
# DATABASE_URL, DIRECT_URL, SESSION_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS

# 3. Generar cliente Prisma y sincronizar esquema
npx prisma generate
npx prisma db push

# 4. Levantar servidor de desarrollo
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

---

## Documentación Técnica Completa

Toda la documentación actualizada al día (`v2.6.0`) se encuentra en la carpeta [`docs/`](./docs/README.md):

- [Índice Maestro (`docs/README.md`)](./docs/README.md)
- [Visión General y Módulos (`docs/overview.md`)](./docs/overview.md)
- [Especificaciones Técnicas (`docs/especificaciones_tecnicas.md`)](./docs/especificaciones_tecnicas.md)
- [Esquema PostgreSQL / Prisma (`docs/schema_postgres.md`)](./docs/schema_postgres.md)
- [Referencia de Endpoints API (`docs/endpoints.md`)](./docs/endpoints.md)
- [Despliegue en VPS con Docker y Dokploy (`docs/despliegue_vps.md`)](./docs/despliegue_vps.md)
- [Historial de Versiones (`docs/CHANGELOG.md`)](./docs/CHANGELOG.md)

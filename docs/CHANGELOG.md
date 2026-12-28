# Historial de Versiones (`CHANGELOG`) — Lojafac SRI

## `v2.6.0` (2026-12-28) — POS Optimizado y Documentación Completa
- **POS (`PosTab.tsx`)**: Extraído a componente independiente con carga diferida (`next/dynamic`).
- **Buscador inteligente de clientes**: Autocomplete por cédula/RUC, nombre, correo y celular con teclado (`↑`/`↓`/`Enter`) y creación rápida prellenada.
- **Buscador de productos en vivo**: Filtra la grilla al escribir + soporte instantáneo para lectores de código de barras + badges de cantidad en carrito y precio final con IVA.
- **Caja avanzada**: Formas de pago SRI (`01`, `20`, `16`, `19`), botones rápidos de billetes (`Exacto`, `\$5`, `\$10`, `\$20`, `\$50`), cantidad editable, descuentos por ítem, tickets en espera (`localStorage`), alerta inline del límite SRI de \$50 y atajos (`F2`, `F4`, `F9`).
- **Documentación**: Renovación total de `README.md` y toda la carpeta `docs/` sincronizada con `v2.6.0`.

## `v2.5.0` (2026-12-28) — Módulo de Reportes para Declaraciones SRI
- Endpoint `GET /api/reports/sri` (`format=json | excel | pdf | zip`) con soporte Semestral, Mensual, Anual y Personalizado.
- Generador PKZIP nativo (`src/lib/zip-builder.ts`) sin dependencias externas.
- Vista `SriReportsTab.tsx` con resumen Formulario 104 / RIMPE, desglose mensual, formas de pago y descargas en Excel (3 hojas), PDF y ZIP de XMLs.

## `v2.4.0` – `v2.4.2` (2026-12-28) — Rendimiento, Sidebar y Paginación Inteligente
- Extracción de `DashboardTab.tsx` y carga diferida (`next/dynamic`) para 9 módulos pesados.
- Menú lateral unificado en una sola línea (`Planes y Firma`).
- Paginación con elipsis inteligente (`1 2 3 … 70`), salto directo de página y barra compacta móvil en Historial SRI.

## `v2.3.0` (2026-12-28) — Módulo de Proformas / Cotizaciones
- Modelo `Proforma` en Prisma + `MIGRACION_PRODUCCION_COMPLETA.sql` + APIs `/api/proformas` y `/api/proformas/pdf`.
- Vista `ProformasTab.tsx` con generación de PDF y conversión en 1 clic a factura SRI.

## `v2.2.0` (2026-12-28) — Vigencia de Certificado `.p12` y PWA
- Lector automático de expiración `.p12` (`src/lib/p12-info.ts`) con alertas en Dashboard y Configuración.
- Soporte instalable como PWA (`public/manifest.json`, `public/icon-app.svg`).

## `v2.1.0` (2026-12-28) — Recuperación de Contraseña por Correo
- Flujo de 2 pasos (`/api/auth/forgot-password` y `/api/auth/reset-password`) con códigos temporales.

## `v2.0.0` (2026-12-28) — Seguridad de Autenticación (`scrypt` + Cookies `HttpOnly`)
- Módulo centralizado `src/lib/auth.ts`: hashing `scrypt` con migración transparente, sesiones firmadas con cookie `HttpOnly` y `/api/auth/logout`.

## `v1.8.0` – `v1.9.2` (2026-12-27) — Diseño Móvil Responsivo y Registro en 2 Pasos
- Barra de navegación móvil inferior, vistas responsivas en tarjetas y corrección de viewport iOS.
- Página dedicada `/registro` en 2 pasos alineada a los planes vigentes.
- Limpieza visual de iconos y botón CTA destacado en `/auth`.

## `v1.5.0` – `v1.7.1` (2026-12-27) — Importador Histórico SRI, Dashboard Desacoplado y Gestión de Planes
- Importador masivo de facturas históricas (PDF, XML, JSON) con reparación (`updateExisting`) y enriquecimiento de clientes.
- Dashboard desacoplado (`summary=true`, sin caché) e historial ordenado cronológicamente (`fechaEmision DESC, secuencial DESC`) paginado de 15 en 15.
- Gestión moderna de empresas en Admin (`AdminCompanyManageModal.tsx`) y limpieza de datos precargados en *Emitir Factura*.

## `v1.0.0` – `v1.4.0` (2026-12-14 – 2026-12-26) — Base SaaS Multi-Establecimiento, E-commerce y Firmador PDF
- Planes dinámicos (`BillingPlan`), firma electrónica de 1 a 5 años con 1 año de facturación incluido, tienda/carrito/checkout (`/tienda`, `/carrito`, `/checkout`).
- Multi-establecimiento con configuración fiscal independiente y firma `.p12` compartida por RUC.
- Firmador de documentos PDF (única/múltiple firma), Cloudinary, tutoriales guiados y monitor de versión en vivo (`AdminVersionBanner`).

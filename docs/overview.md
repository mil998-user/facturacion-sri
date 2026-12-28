# Visión General del Sistema — Lojafac (`v2.6.0`)

**Lojafac** es una plataforma SaaS multi-tenant diseñada para emitir comprobantes electrónicos válidos ante el **Servicio de Rentas Internas (SRI) de Ecuador**, combinando facturación fiscal, punto de venta, reportes tributarios, proformas, firmador de PDFs y tienda de planes/firmas electrónicas.

---

## 1. Roles y Accesos

1. **Super Administrador (`/auth` → pestaña Admin)**:
   - Gestión de empresas registradas (activar/suspender, asignar planes dinámicos, créditos de facturas, multi-establecimiento, vencimiento).
   - Configuración de marca, SEO, cuentas bancarias con QR, planes comerciales dinámicos (`BillingPlan`) y tarifas diferenciadas de firma electrónica (Natural / Jurídica, 1 a 5 años).
   - Aprobación de pagos (`PaymentRequest`) y gestión de pedidos de firma electrónica (`SignatureOrder`) con activación automática del plan anual.
   - Configuración de **Cloudinary** para almacenamiento multimedia y monitor de versión en vivo (`AdminVersionBanner` vía `/api/admin/version`).
   - Exportación e importación completa de la base de datos en JSON.
2. **Empresa / Emisor (`/auth` o `/registro`)**:
   - Registro simplificado en 2 pasos (`/registro`) alineado a los planes vigentes.
   - Acceso completo a Dashboard analítico, Punto de Venta (POS), Emitir Factura, Proformas, Historial SRI, Reportes de Declaraciones SRI, Clientes, Productos, Establecimientos y Cajas, Planes y Firma, Firmador de PDFs, Configuración Emisor, API & Ecommerce y Tutoriales Guiados.
3. **Cajero / Operador Delegado**:
   - Inicia sesión con credenciales propias de un `EmissionPoint` y opera exclusivamente sobre su caja asignada (POS, Facturación, Historial).

---

## 2. Módulos Funcionales (`v2.6.0`)

### Facturación Electrónica SRI y RIDE Bajo Demanda
- Generación de XML estándar SRI v1.1.0, cálculo de clave de acceso (49 dígitos, módulo 11), firma **XAdES-BES** en servidor usando el `.p12` del emisor y transmisión SOAP a **Recepción** y **Autorización** (Pruebas y Producción).
- Validación preventiva de cédula/RUC ecuatoriano y regla SRI del límite de **\$50.00** para *Consumidor Final*.
- Los **PDF RIDE no se almacenan en base de datos ni en disco** (`pdfRIDE: null`): se generan al vuelo bajo demanda mediante `/api/invoices/download-pdf` a partir de los datos de la factura, manteniendo la base liviana incluso con miles de comprobantes.
- Envío automático por correo electrónico (XML + RIDE PDF) y reenvío manual desde el historial.

### Punto de Venta (POS) Optimizado (`PosTab.tsx`)
- **Buscador inteligente de clientes**: filtrado instantáneo por cédula/RUC, nombre, correo o celular, navegación por teclado (`↑`/`↓`/`Enter`) y botón de creación rápida prellenada si el cliente no existe.
- **Buscador de productos en tiempo real + pistola lectora**: filtra la grilla en vivo y con `Enter` agrega coincidencias exactas de código de barras o resultado único.
- **Formas de pago SRI**: Efectivo (`01`), Transferencia (`20`), Tarjeta Débito (`16`), Tarjeta Crédito (`19`), con calculadora de cambio y botones de billetes rápidos (`Exacto`, `\$5`, `\$10`, `\$20`, `\$50`).
- **Control en caja**: cantidades editables directamente, descuentos por ítem, pausa/reanudación de hasta 5 tickets en espera (`localStorage`), alerta en vivo del límite SRI de \$50 y atajos (`F2`, `F4`, `F9`).

### Reportes para Declaraciones SRI (`SriReportsTab.tsx`)
- Compatible con **Régimen General**, **RIMPE Emprendedor** y **RIMPE Negocio Popular**.
- Periodos: **Semestral** (1er Semestre Ene–Jun / 2do Semestre Jul–Dic), **Mensual**, **Anual** y **Personalizado**, con filtro opcional por sucursal/caja.
- Vista previa tributaria (Tarifa 0%, Base Gravada IVA, IVA Generado, Total Declarable, Desglose mensual, Formas de pago, Sucursales).
- 3 exportaciones en un clic:
  1. **Excel Contable (`.xls` SpreadsheetML de 3 hojas)**: Resumen Declaración SRI, Desglose Mensual y Detalle Facturas.
  2. **PDF Tributario**: resumen formal listo para entregar al contador.
  3. **Paquete ZIP de XMLs**: todos los XML autorizados del periodo en un `.zip` generado nativamente.

### Proformas / Cotizaciones (`ProformasTab.tsx`)
- Creación, edición, seguimiento de estados (`PENDIENTE`, `ACEPTADA`, `FACTURADA`, `ANULADA`), descarga en PDF y conversión en 1 clic a factura electrónica SRI.

### Multi-Establecimiento y Cajas (`ClientEstablishmentsManager.tsx`, `EmissionPointsTab.tsx`)
- Cada establecimiento (`001`, `002`, ...) puede personalizar su nombre comercial, dirección, correo, teléfono, régimen, obligado a llevar contabilidad, ambiente, secuencial de inicio y logo para RIDE.
- La firma electrónica `.p12` se sube **una sola vez** a nivel del RUC y es compartida automáticamente por todos los establecimientos.
- Al iniciar sesión con múltiples establecimientos, el usuario elige su sucursal activa (`EstablishmentSelectorModal`).

### Firmador de Documentos PDF (`PdfSignerWorkspace.tsx`)
- Carga de archivos PDF, colocación interactiva del sello visual de firma con seguimiento del cursor en cualquier página y posición (firma única o múltiple) usando el certificado `.p12` de la empresa.

### E-commerce de Planes y Firma Electrónica (`/tienda`, `/carrito`, `/checkout`)
- Catálogo público de planes y firmas electrónicas (Persona Natural y Jurídica, de 1 a 5 años, con 1 año de facturación incluido).
- Flujo completo de carrito y checkout con carga de cédula frontal/posterior y comprobante de pago (almacenados en Cloudinary si está configurado).

### Importador Histórico SRI (`ImportSriInvoicesModal.tsx`)
- Importación masiva de comprobantes desde otros sistemas (reporte PDF, XMLs oficiales o lotes JSON) con modo de reparación (`updateExisting`), enriquecimiento masivo de clientes y actualización automática del Dashboard.

### Tutoriales Guiados, Alertas `.p12` y PWA
- Recorrido interactivo paso a paso (`GuidedTourOverlay.tsx` + `TutorialsHub.tsx`).
- Lectura automática de vigencia del certificado `.p12` con alertas preventivas antes de expirar.
- Aplicación instalable como **PWA** en escritorio y teléfonos (`public/manifest.json`) con navegación móvil inferior optimizada.

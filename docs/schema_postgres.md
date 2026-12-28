# Esquema de Base de Datos PostgreSQL (Prisma) — `v2.6.0`

El esquema oficial reside en [`prisma/schema.prisma`](../prisma/schema.prisma) y utiliza **PostgreSQL** con Prisma ORM v6. El script de migración acumulada para servidores en producción se mantiene en [`MIGRACION_PRODUCCION_COMPLETA.sql`](../MIGRACION_PRODUCCION_COMPLETA.sql).

---

## Resumen de Modelos (13 Tablas)

### 1. `Issuer` (Empresas / Emisores SRI)
Entidad principal multi-tenant.
- **Identidad fiscal**: `ruc` (`@unique`), `nombres`, `apellidos`, `nombreEmpresa`, `razonSocial`, `direccion`, `email`, `celular`, `establecimiento`, `puntoEmision`, `obligadoContabilidad`, `regimen`, `ambiente` (`1`=Pruebas, `2`=Producción), `startSecuencial`, `logo`.
- **Firma electrónica compartida**: `firmaElectronica` (`.p12` en Base64), `codigoSri` (contraseña). Se sube una sola vez por RUC y aplica a todos sus establecimientos.
- **Gestión SaaS**: `password` (hash `scrypt`), `status` (`ACTIVE` | `SUSPENDED`), `planType` (`PAY_PER_INVOICE` | `PACKAGE` | `UNLIMITED` | `ANNUAL_SIGNATURE`), `planName`, `monthlyFee`, `balance`, `invoiceCredits`, `unlimitedInvoices`, `allowMultiEstablishment`, `subscriptionEnds`.
- **Integraciones**: `apiKey` (`@unique`), `apiKeyCreatedAt`.

### 2. `Establishment` (Establecimientos / Sucursales)
- `codigo` (3 dígitos SRI: `"001"`, `"002"`, ...), `puntoEmision`, `nombreComercial`, `razonSocial?`, `direccion`, `direccionMatriz?`, `email?`, `telefono?`, `obligadoContabilidad?`, `regimen?`, `ambiente?`, `startSecuencial`, `logo?`, `esPrincipal`, `activo`.
- Relación `issuerId → Issuer` con índice único `@@unique([issuerId, codigo])`.

### 3. `EmissionPoint` (Puntos de Emisión / Cajas)
- `establecimiento`, `puntoEmision`, `nombre`, `username?` (`@unique`), `password?`, `secuencialInicio`, `activo`.
- Relaciones: `issuerId → Issuer`, `establishmentId? → Establishment`.
- Índice único: `@@unique([issuerId, establecimiento, puntoEmision])`.

### 4. `Client` e `IssuerClient` (Cartera de Clientes)
- `Client`: `nombres`, `tipoIdentificacion` (`04`=RUC, `05`=Cédula, `06`=Pasaporte, `07`=Consumidor Final), `identificacion` (`@unique`), `direccion`, `mail`, `celular`, `telefono?`.
- `IssuerClient`: tabla pivote `@@unique([issuerId, clientId])` que vincula clientes a la cartera de cada empresa sin duplicar identificaciones globales.

### 5. `Product` (Catálogo de Productos)
- `nombre`, `codigoPrincipal`, `descripcion?` (soporta `CAT:NOMBRE` para categorías en POS), `precio`, `iva` (ej. `0`, `12`, `15`), `imagen?`, `issuerId`.
- Índice único: `@@unique([issuerId, codigoPrincipal])`.

### 6. `Invoice` e `InvoiceItem` (Facturas Electrónicas SRI)
- `Invoice`: `secuencial`, `establecimiento`, `puntoEmision`, `claveAcceso?` (`@unique`), `xmlNoFirmado?`, `xmlAutorizado?`, `pdfRIDE?` (permanece `null` por diseño; se genera bajo demanda), `estado` (`CREADA`, `FIRMADA`, `RECIBIDA`, `AUTORIZADA`, `DEVUELTA`, `RECHAZADA`, `ANULADA`), `fechaEmision`, `tipoAmbiente`, `subtotal0`, `subtotalIva`, `valorIva`, `total`, `formaPago`, `observaciones?`.
- Índices optimizados para consultas masivas y reportes SRI: `[issuerId, fechaEmision]`, `[issuerId, estado]`, `[issuerId, puntoEmision]`, `[clientId]`, `[secuencial]`.
- `InvoiceItem`: `cantidad`, `precioUnitario`, `descuento`, `total`, `notaExtra1?`, `notaExtra2?`, `invoiceId`, `productId`.

### 7. `Proforma` (Cotizaciones / Presupuestos)
- `numero` (ej. `PRO-000001`), datos snapshot del cliente (`clientIdentificacion`, `clientNombres`, `clientTipoIdentificacion`, `clientDireccion`, `clientMail`, `clientCelular`), `fechaEmision`, `validezDias`, `subtotal0`, `subtotalIva`, `valorIva`, `total`, `estado` (`PENDIENTE` | `ACEPTADA` | `FACTURADA` | `ANULADA`), `observaciones?`, `itemsJson`, `issuerId`.

### 8. `BillingPlan` (Planes Comerciales Dinámicos)
- `code` (`@unique`), `name`, `description?`, `billingType` (`PAY_PER_INVOICE` | `PACKAGE` | `UNLIMITED`), `price`, `invoiceLimit`, `isUnlimited`, `durationDays`, `allowMultiEstablishment`, `features`, `badge?`, `highlighted`, `active`, `sortOrder`.

### 9. `SignatureOrder` (Pedidos de Firma Electrónica 1–5 Años)
- `tipoPersona` (`NATURAL` | `JURIDICA`), `vigenciaAnios` (`1..5`), `monto`, datos del solicitante (`ruc`, `razonSocial`, `nombreSolicitante`, `cedulaSolicitante`, `email`, `celular`), `bancoDestino`, `referenciaPago`, `comprobanteBase64?` / URL Cloudinary, `cedulaFrontalBase64?`, `cedulaPosteriorBase64?`, `estadoPago`, `estadoFirma`, `notasAdmin?`, fechas de solicitud/aprobación/entrega, `issuerId`.

### 10. `PaymentRequest` (Solicitudes de Pago y Recargas)
- `ruc`, `razonSocial`, `monto`, `tipo` (`TOPUP` | `PACKAGE` | `UNLIMITED` | `SIGNATURE_PURCHASE`), `planId?`, `planName?`, `referencia`, `bancoDestino`, `estado` (`PENDIENTE` | `APROBADO` | `RECHAZADO`), `fechaSolicitud`, `fechaProcesado?`, `issuerId`.

### 11. `BankAccount` (Cuentas Bancarias y QR)
- `banco`, `tipoCuenta`, `numeroCuenta`, `titular`, `identificacionTitular?`, `qrCode?`, `activo`.

### 12. `SystemConfig` (Configuración Global SaaS, fila única `id = 1`)
- Credenciales de Super Admin, WhatsApp soporte, marca/SEO (`systemName`, `pageTitle`, `systemLogo`, `systemFavicon`, `loginTitle`, `loginSubtitle`, `metaDescription`, `metaKeywords`), tarifas base (`pricePerInvoice`, `monthlyPlanFee`, `packagePlanInvoices`), matriz de precios de firma electrónica (`signaturePriceNatural1Y..5Y`, `signaturePriceJuridica1Y..5Y`, `signatureIncludedMonths`, `signatureIncludedInvoices`) y credenciales **Cloudinary** (`cloudinaryCloudName`, `cloudinaryApiKey`, `cloudinaryApiSecret`, `cloudinaryFolder`).

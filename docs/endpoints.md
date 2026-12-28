# Referencia de Endpoints API — Lojafac (`v2.6.0`)

Todos los endpoints viven bajo `src/app/api/`. Las peticiones internas de empresa envían el encabezado `x-issuer-id` (además de la cookie de sesión `HttpOnly`). Los endpoints administrativos verifican la sesión o clave de Super Administrador (`src/lib/auth.ts`).

---

## 1. Autenticación y Recuperación
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/auth/forgot-password` | Envía código temporal de recuperación de contraseña al correo registrado del emisor. |
| `POST` | `/api/auth/reset-password` | Valida código y actualiza contraseña (almacenada con `scrypt`). |
| `POST` | `/api/auth/logout` | Revoca y limpia la cookie de sesión `HttpOnly`. |

## 2. Emisores, Establecimientos y Cajas
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET / POST / PUT / PATCH` | `/api/issuer` | Login, registro, lectura de perfil (incluye estado de vigencia `.p12`), actualización fiscal, actualización de plan/estado desde Admin. |
| `POST` | `/api/issuer/verify-signature` | Valida el archivo `.p12` y contraseña, devolviendo titular y fechas de vigencia. |
| `GET / POST / DELETE` | `/api/issuer/api-key` | Consulta, generación y revocación de `apiKey` para integraciones externas. |
| `GET / POST / PUT / DELETE` | `/api/establishments` | CRUD de establecimientos/sucursales (`001`, `002`, ...) con configuración fiscal y logo independientes. |
| `GET / POST / PUT / DELETE` | `/api/emission-points` | CRUD de puntos de emisión/cajas y credenciales de cajeros delegados. |

## 3. Facturación Electrónica SRI e Historial
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET / POST` | `/api/invoices` | Listado paginado (`page`, `limit=15`), resumen completo para Dashboard (`all=true&summary=true`) y emisión de factura electrónica firmada (XAdES-BES) hacia el SRI. |
| `GET` | `/api/invoices/download-pdf` | Genera y descarga el **PDF RIDE bajo demanda** (sin almacenamiento en disco/BD). |
| `GET` | `/api/invoices/download-xml` | Descarga el XML autorizado por el SRI. |
| `POST` | `/api/invoices/query-sri` | Reconsulta el estado de autorización ante el Web Service del SRI por clave de acceso. |
| `POST` | `/api/invoices/cancel` | Marca/anula un comprobante según flujo operativo. |
| `POST` | `/api/invoices/resend-email` | Reenvía correo al cliente con RIDE PDF y XML adjuntos. |
| `GET` | `/api/invoices/export` | Exportación rápida de facturas del historial. |
| `POST` | `/api/invoices/import-sri` | Importación masiva histórica (PDF, XML oficial o lote JSON) con modo reparación (`updateExisting`). |

## 4. Reportes de Declaraciones SRI (`v2.5.0`)
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/reports/sri` | Genera reporte tributario por periodo (`SEMESTRAL`, `MENSUAL`, `ANUAL`, `PERSONALIZADO`), con filtro opcional de establecimiento/punto de emisión y formato `json` (vista previa), `excel` (3 hojas), `pdf` (resumen contable) o `zip` (XMLs autorizados). |

## 5. Proformas / Cotizaciones (`v2.3.0`)
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET / POST / PATCH / DELETE` | `/api/proformas` | CRUD y cambio de estado de proformas (`PENDIENTE`, `ACEPTADA`, `FACTURADA`, `ANULADA`). Auto-inicializa la tabla si faltara en entornos legacy. |
| `GET` | `/api/proformas/pdf` | Genera y descarga la proforma en formato PDF bajo demanda. |

## 6. Clientes y Productos
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET / POST / DELETE` | `/api/clients` | Cartera de clientes vinculada al emisor (`IssuerClient`), creación/actualización y enlace global por identificación. |
| `GET` | `/api/clients/lookup` | Consulta rápida de cliente existente por cédula o RUC. |
| `GET / POST / DELETE` | `/api/products` | Catálogo de productos por emisor (soporta categorías mediante prefijo `CAT:` en descripción). |

## 7. Firmador de Documentos PDF y Multimedia
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `POST` | `/api/pdf-signer` | Firma digitalmente archivos PDF (firma única o múltiple en coordenadas exactas) usando el `.p12` del emisor. |
| `POST` | `/api/upload` | Subida de imágenes/comprobantes a Cloudinary (o fallback seguro) usando credenciales configuradas en `SystemConfig`. |

## 8. Planes, Tienda E-commerce, Pagos y Firmas
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET / POST / PUT / DELETE` | `/api/plans` | Catálogo público y administración de planes dinámicos (`BillingPlan`). |
| `POST` | `/api/checkout` | Procesamiento de órdenes del carrito e-commerce (`/tienda` → `/carrito` → `/checkout`). |
| `GET / POST / PUT` | `/api/payments` | Solicitudes de pago/recarga/paquetes (`PaymentRequest`) y aprobación desde Admin. |
| `GET / POST / PUT` | `/api/signatures` | Pedidos de firma electrónica (1–5 años, Natural/Jurídica, cédula frontal/posterior) con activación automática del año de facturación al aprobar. |
| `GET / POST / PUT / DELETE` | `/api/bank-accounts` | Cuentas bancarias y códigos QR para pagos por transferencia. |
| `GET / POST` | `/api/system-config` | Configuración global SaaS (marca, SEO, tarifas, firma, Cloudinary). |

## 9. Administración y Diagnóstico
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/admin/version` | Devuelve versión local (`APP_VERSION_INFO`) comparada contra el último commit en GitHub `main`. |
| `GET` | `/api/admin/export-db` | Exportación completa de la base de datos en JSON (solo Admin). |
| `POST` | `/api/admin/import-db` | Importación/restauración controlada de respaldo JSON (solo Admin). |
| `POST` | `/api/admin/test-email` | Envío de correo de prueba para verificar credenciales SMTP. |

## 10. API Pública REST (`/api/v1/*`)
Autenticación mediante cabecera `x-api-key: <apiKey_de_la_empresa>`.

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/status` | Verifica validez de la API Key, estado de la empresa y cupo/saldo disponible. |
| `GET` | `/api/v1/emission-points` | Lista los puntos de emisión activos de la empresa. |
| `GET` | `/api/v1/clients/lookup` | Consulta datos de un cliente por identificación. |
| `POST` | `/api/v1/invoices` | Emite y autoriza una factura electrónica SRI desde un sistema externo. |
| `GET` | `/api/v1/invoices/[claveAcceso]` | Consulta estado, totales y datos de autorización de una factura por su clave de acceso. |

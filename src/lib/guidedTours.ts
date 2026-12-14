export type TourCheckKey =
  | "hasSignature"
  | "hasEstablishment"
  | "hasProducts"
  | "hasClients"
  | "hasInvoices";

export interface TourStep {
  id: string;
  tab: string;
  targetSelector?: string;
  title: string;
  description: string;
  actionHint: string;
  checkKey?: TourCheckKey;
}

export interface GuidedTour {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  audience: "client" | "admin";
  category: string;
  recommendedTabs?: string[];
  steps: TourStep[];
}

export const GUIDED_TOURS: GuidedTour[] = [
  {
    id: "onboarding_full",
    title: "Recorrido Completo: De Cero a tu Primera Factura",
    subtitle: "Te guiamos paso a paso por toda la plataforma mientras dejas tu cuenta 100% lista para facturar al SRI.",
    duration: "4 min",
    audience: "client",
    category: "Inicio Rápido",
    recommendedTabs: ["dashboard", "guia"],
    steps: [
      {
        id: "full-1-settings",
        tab: "settings",
        targetSelector: '[data-tour="tab-settings"]',
        title: "1. Configura tu Emisor y Firma Electrónica (.p12)",
        description:
          "Aquí subes tu firma electrónica (.p12) una sola vez para tu RUC, ingresas tu clave SRI, defines si estás en Pruebas o Producción y cargas el logo de tu empresa.",
        actionHint: "Puedes aprovechar ahora mismo para subir tu archivo .p12, verificar su vigencia y guardar los cambios.",
        checkKey: "hasSignature",
      },
      {
        id: "full-2-establishments",
        tab: "emission_points",
        targetSelector: '[data-tour="establishments-panel"]',
        title: "2. Configura tus Establecimientos y Cajas SRI",
        description:
          "Todos tus establecimientos comparten el mismo RUC y la misma firma .p12, pero cada sucursal (001, 002, 003...) puede tener su propio logo, dirección, régimen, ambiente y secuencial.",
        actionHint: "Haz clic en 'Configurar' en tu matriz o crea una nueva sucursal si cuentas con Plan Pro o Firma Electrónica.",
        checkKey: "hasEstablishment",
      },
      {
        id: "full-3-switcher",
        tab: "dashboard",
        targetSelector: '[data-tour="establishment-switcher"]',
        title: "3. Cambia de Sucursal en 1 Clic",
        description:
          "En la barra superior siempre verás el establecimiento activo. Al iniciar sesión o al hacer clic aquí podrás cambiar de sucursal y todo el sistema quedará listo para facturar desde ella.",
        actionHint: "Haz clic en el selector superior cuando necesites cambiar de establecimiento sin cerrar sesión.",
      },
      {
        id: "full-4-products",
        tab: "products",
        targetSelector: '[data-tour="tab-products"]',
        title: "4. Registra tus Productos o Servicios",
        description:
          "Crea tu catálogo con código principal, nombre, precio unitario y porcentaje de IVA (0%, 15%, etc.) para facturar en segundos desde el POS o Nueva Factura.",
        actionHint: "Crea al menos un producto o servicio ahora mismo para probar la emisión.",
        checkKey: "hasProducts",
      },
      {
        id: "full-5-clients",
        tab: "clients",
        targetSelector: '[data-tour="tab-clients"]',
        title: "5. Registra tus Clientes",
        description:
          "Guarda tus clientes frecuentes con su Cédula o RUC, correo electrónico y dirección. Al emitir una factura también puedes consultarlos al instante.",
        actionHint: "Agrega un cliente (o usa Consumidor Final en ventas menores a $50).",
        checkKey: "hasClients",
      },
      {
        id: "full-6-pos",
        tab: "pos",
        targetSelector: '[data-tour="tab-pos"]',
        title: "6. Emite tu Primera Factura (POS o Guiada)",
        description:
          "Desde Punto de Venta (POS) cobras en segundos agregando ítems al carrito. Si prefieres un formulario detallado, usa la pestaña 'Nueva Factura'. El sistema firma, envía al SRI y genera el RIDE PDF automáticamente.",
        actionHint: "Selecciona un cliente, agrega un producto y presiona emitir para autorizar tu primera factura.",
        checkKey: "hasInvoices",
      },
      {
        id: "full-7-history",
        tab: "history",
        targetSelector: '[data-tour="tab-history"]',
        title: "7. Descarga RIDE PDF, XML y Reportes",
        description:
          "En el Historial puedes descargar el RIDE en PDF, el XML autorizado, reenviar la factura al correo del cliente, consultar estados SRI o exportar tus ventas para contabilidad.",
        actionHint: "Tu recorrido está completo. Puedes repetir cualquier módulo cuando lo necesites desde '? Tutorial'.",
      },
    ],
  },
  {
    id: "issuer_signature",
    title: "Configuración del Emisor y Firma .p12",
    subtitle: "Aprende a subir tu certificado digital, verificar su caducidad, activar Producción SRI y cargar tu logo.",
    duration: "2 min",
    audience: "client",
    category: "Configuración",
    recommendedTabs: ["settings"],
    steps: [
      {
        id: "sig-1",
        tab: "settings",
        targetSelector: '[data-tour="tab-settings"]',
        title: "Datos Tributarios y Ambiente SRI",
        description:
          "Verifica que tu Razón Social, Dirección Matriz, Régimen (General / RIMPE) y Obligado a Contabilidad coincidan con tu RUC del SRI. Usa 'Pruebas' para ensayar y cambia a 'Producción' cuando estés listo para emitir facturas reales.",
        actionHint: "Revisa tus datos en pantalla y asegúrate de seleccionar el ambiente correcto.",
      },
      {
        id: "sig-2",
        tab: "settings",
        targetSelector: '[data-tour="tab-settings"]',
        title: "Subir y Verificar Firma Electrónica (.p12)",
        description:
          "Carga tu archivo .p12 e ingresa la contraseña de la firma. Solo necesitas subirla una vez: se aplicará automáticamente a todos tus establecimientos bajo tu mismo RUC.",
        actionHint: "Sube tu .p12, escribe la clave y presiona 'Guardar' para dejar habilitada la firma electrónica.",
        checkKey: "hasSignature",
      },
    ],
  },
  {
    id: "establishments_boxes",
    title: "Establecimientos, Sucursales y Cajas SRI",
    subtitle: "Cómo crear varias sucursales (001, 002...), configurar cada una y delegar cajas a cajeros.",
    duration: "2 min",
    audience: "client",
    category: "Multi-Sucursal",
    recommendedTabs: ["emission_points"],
    steps: [
      {
        id: "est-1",
        tab: "emission_points",
        targetSelector: '[data-tour="establishments-panel"]',
        title: "Configuración Independiente por Sucursal",
        description:
          "Cada establecimiento tiene su propio código SRI (001, 002, 003...), dirección tributaria, nombre comercial, correo, régimen, ambiente y logo para el RIDE PDF, compartiendo tu mismo RUC y firma .p12.",
        actionHint: "Presiona 'Configurar' en cualquier tarjeta o 'Nuevo establecimiento' para añadir una sucursal.",
        checkKey: "hasEstablishment",
      },
      {
        id: "est-2",
        tab: "emission_points",
        targetSelector: '[data-tour="establishment-switcher"]',
        title: "Selector de Sucursal Activa",
        description:
          "Al iniciar sesión te aparecerán tus establecimientos para elegir con cuál trabajar. También puedes cambiar en cualquier momento desde este botón en la barra superior.",
        actionHint: "Haz clic en el indicador de sucursal arriba para probar el cambio rápido.",
      },
      {
        id: "est-3",
        tab: "emission_points",
        targetSelector: '[data-tour="tab-emission-points"]',
        title: "Puntos de Emisión (Cajas) y Cajeros",
        description:
          "Debajo de tus establecimientos puedes crear puntos de emisión (001, 002...) con secuencial independiente e incluso asignar usuario y clave para cajeros delegados.",
        actionHint: "Desplázate hacia abajo para administrar las cajas registradoras de cada sucursal.",
      },
    ],
  },
  {
    id: "products_clients",
    title: "Catálogo de Productos y Clientes",
    subtitle: "Organiza tu inventario con IVA correcto y agiliza el registro de clientes por RUC o Cédula.",
    duration: "2 min",
    audience: "client",
    category: "Catálogos",
    recommendedTabs: ["products", "clients"],
    steps: [
      {
        id: "cat-1",
        tab: "products",
        targetSelector: '[data-tour="tab-products"]',
        title: "Crear Productos y Servicios",
        description:
          "Define un código único (ej. PROD-001), descripción, precio base sin IVA y el porcentaje de IVA correspondiente (0% o 15%). También puedes subir una imagen para identificarlo rápido en el POS.",
        actionHint: "Crea o edita un producto en esta pantalla.",
        checkKey: "hasProducts",
      },
      {
        id: "cat-2",
        tab: "clients",
        targetSelector: '[data-tour="tab-clients"]',
        title: "Directorio de Clientes",
        description:
          "Registra clientes con su tipo de identificación (RUC, Cédula, Pasaporte), correo electrónico (donde recibirán automáticamente el PDF y XML) y dirección.",
        actionHint: "Registra tu primer cliente o edita uno existente.",
        checkKey: "hasClients",
      },
    ],
  },
  {
    id: "invoicing_pos",
    title: "Emitir Facturas (POS y Factura Guiada)",
    subtitle: "Domina el Punto de Venta rápido y el formulario guiado de facturación electrónica SRI.",
    duration: "2 min",
    audience: "client",
    category: "Facturación",
    recommendedTabs: ["pos", "billing"],
    steps: [
      {
        id: "inv-1",
        tab: "pos",
        targetSelector: '[data-tour="tab-pos"]',
        title: "Punto de Venta (POS Express)",
        description:
          "Ideal para atención en mostrador. Busca productos por nombre o código de barras, agrégalos al carrito, elige el cliente y la forma de pago SRI para emitir en segundos.",
        actionHint: "Prueba buscar un producto y agregarlo al carrito del POS.",
      },
      {
        id: "inv-2",
        tab: "billing",
        targetSelector: '[data-tour="tab-billing"]',
        title: "Nueva Factura Guiada",
        description:
          "Si necesitas agregar descuentos detallados, notas adicionales por ítem u observaciones especiales en el comprobante, utiliza esta vista guiada.",
        actionHint: "Revisa los campos de cliente, ítems y forma de pago antes de autorizar en el SRI.",
        checkKey: "hasInvoices",
      },
    ],
  },
  {
    id: "history_reports",
    title: "Historial, RIDE PDF y Reportes Contables",
    subtitle: "Descarga tus comprobantes autorizados, reenvía correos y exporta tus ventas mensuales.",
    duration: "1 min",
    audience: "client",
    category: "Reportes",
    recommendedTabs: ["history"],
    steps: [
      {
        id: "hist-1",
        tab: "history",
        targetSelector: '[data-tour="tab-history"]',
        title: "Gestión de Comprobantes Emitidos",
        description:
          "Aquí encuentras todas tus facturas con su estado SRI (Autorizada, Recibida, Anulada). Puedes descargar el RIDE PDF, el XML oficial, reenviar por correo o consultar el estado en vivo.",
        actionHint: "Usa los filtros por fecha, búsqueda o punto de emisión para ubicar cualquier comprobante.",
      },
    ],
  },
  {
    id: "plans_signature_buy",
    title: "Planes, Recargas y Compra de Firma Electrónica",
    subtitle: "Cómo recargar saldo ($0.10/factura), activar Plan Pro ($30 / 200 facturas) o comprar tu Firma con 1 año incluido.",
    duration: "2 min",
    audience: "client",
    category: "Suscripción",
    recommendedTabs: ["plans_signature"],
    steps: [
      {
        id: "plan-1",
        tab: "plans_signature",
        targetSelector: '[data-tour="tab-plans"]',
        title: "Elige tu Plan o Recarga Billetera",
        description:
          "En la parte superior ves tu saldo o cupo de facturas disponibles. Puedes recargar billetera para pagar $0.10 por factura o adquirir un paquete con múltiples establecimientos incluidos.",
        actionHint: "Haz clic en 'Recargar billetera' o elige cualquiera de los planes disponibles.",
      },
      {
        id: "plan-2",
        tab: "plans_signature",
        targetSelector: '[data-tour="tab-plans"]',
        title: "Compra tu Firma Electrónica (1 a 5 Años)",
        description:
          "Más abajo puedes solicitar tu firma electrónica (Persona Natural o Jurídica, de 1 a 5 años). Al aprobarse tu compra se activa de inmediato 1 año completo de facturación.",
        actionHint: "Desplázate hasta la sección 'Adquirir Firma Electrónica' para consultar precios y enviar tu comprobante.",
      },
    ],
  },
  {
    id: "pdf_signer_tour",
    title: "Firmador Electrónico de Documentos PDF",
    subtitle: "Aprende a subir un PDF, colocar firma única o múltiple en varias hojas y descargar el documento firmado.",
    duration: "1 min",
    audience: "client",
    category: "Documentos",
    recommendedTabs: ["pdf_signer"],
    steps: [
      {
        id: "pdf-1",
        tab: "pdf_signer",
        targetSelector: '[data-tour="tab-pdf-signer"]',
        title: "Firma cualquier PDF con tu .p12 (Única o Múltiple)",
        description:
          "Sube un archivo .pdf, elige 'Firma única' o 'Múltiple (varias hojas)', haz clic donde quieras estampar tu firma (o usa 'Todas las hojas') y presiona 'Firmar y descargar PDF'.",
        actionHint: "Prueba subir un contrato o documento PDF ahora mismo.",
      },
    ],
  },
  {
    id: "api_ecommerce",
    title: "API REST e Integraciones E-commerce",
    subtitle: "Genera tu API Key para conectar WooCommerce, Shopify o tu propio software.",
    duration: "1 min",
    audience: "client",
    category: "Desarrolladores",
    recommendedTabs: ["api_integrations"],
    steps: [
      {
        id: "api-1",
        tab: "api_integrations",
        targetSelector: '[data-tour="tab-api"]',
        title: "API Key y Documentación de Endpoints",
        description:
          "Genera tu clave secreta de integración y consulta los ejemplos listos para emitir facturas, consultar clientes y descargar RIDE PDF desde sistemas externos.",
        actionHint: "Haz clic en 'Generar API Key' si deseas conectar tu tienda online.",
      },
    ],
  },
  {
    id: "admin_master",
    title: "Recorrido Super Admin SaaS",
    subtitle: "Cómo aprobar pagos, crear planes dinámicos (500, Ilimitado), fijar precios de firma (1-5 años) y activar cuentas.",
    duration: "3 min",
    audience: "admin",
    category: "Administración",
    recommendedTabs: ["admin_approvals", "admin_plans", "admin_companies", "admin_branding"],
    steps: [
      {
        id: "adm-1",
        tab: "admin_approvals",
        targetSelector: '[data-tour="tab-admin-approvals"]',
        title: "1. Aprobar Recargas y Compras de Planes",
        description:
          "Aquí llegan todas las transferencias de recarga ($0.10/factura) y compras de paquetes desde el Ecommerce o panel cliente. Al aprobar, el saldo o las facturas se acreditan al instante.",
        actionHint: "Revisa la referencia bancaria y haz clic en Aprobar para activar inmediatamente.",
      },
      {
        id: "adm-2",
        tab: "admin_plans",
        targetSelector: '[data-tour="tab-admin-plans"]',
        title: "2. Planes Dinámicos, Precios de Firma (1-5 Años) y Aprobaciones",
        description:
          "Desde aquí puedes crear nuevos planes (ej. 500 facturas o Ilimitado), editar los 10 precios diferenciados de Firma Electrónica (Natural/Jurídica x 1 a 5 años), definir el cupo anual y aprobar compras de firma activando 1 año de facturación al instante.",
        actionHint: "Prueba alternar entre las sub-pestañas 'Planes comerciales', 'Precios de firma' y 'Solicitudes de firma'.",
      },
      {
        id: "adm-3",
        tab: "admin_companies",
        targetSelector: '[data-tour="tab-admin-companies"]',
        title: "3. Empresas Registradas y Soporte Remoto",
        description:
          "Administra todas las empresas registradas, ajusta saldos o planes manualmente, suspende/reactiva cuentas o ingresa como soporte técnico a cualquier emisor.",
        actionHint: "Desde aquí tienes control total sobre cada cliente de la plataforma.",
      },
    ],
  },
];

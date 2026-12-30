import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  attachSessionCookie,
  getMasterAdminPassword,
  hashPassword,
  isAdminRequest,
  verifyAdminPassword,
  verifyPassword,
} from "@/lib/auth";
import { inspectP12Certificate } from "@/lib/p12-info";

/**
 * GET /api/issuer
 * Obtiene la configuración del emisor logueado (vía cabecera x-issuer-id) o el primero por defecto.
 */
export async function GET(request: Request) {
  try {
    const issuerIdStr = request.headers.get("x-issuer-id");
    let issuer = null;

    if (issuerIdStr && issuerIdStr !== "default" && issuerIdStr !== "null" && issuerIdStr !== "undefined") {
      issuer = await db.issuer.findUnique({
        where: { id: parseInt(issuerIdStr, 10) },
      });
    } else {
      issuer = await db.issuer.findFirst();
    }

    if (!issuer) {
      // Crear un perfil vacío predeterminado si no existe ninguno en absoluto
      issuer = await db.issuer.create({
        data: {
          ruc: "9999999999999",
          nombres: "CONFIGURAR",
          apellidos: "EMISOR",
          nombreEmpresa: "Empresa Demo",
          razonSocial: "Empresa Demo S.A.",
          direccion: "Av. Principal N123, Quito",
          email: "emisor@example.com",
          celular: "0999999999",
          establecimiento: "001",
          puntoEmision: "001",
          obligadoContabilidad: false,
          regimen: "REGIMEN GENERAL",
          ambiente: 1, // 1 = Pruebas
          password: "admin",
        },
      });
    }

    // --- AUTO-CURACIÓN DE SECUENCIALES FUERA DE SINCRO ---
    const lastInvoice = await db.invoice.findFirst({
      where: { 
        issuerId: issuer.id,
        estado: { in: ["AUTORIZADA", "RECIBIDA"] }
      },
      orderBy: { secuencial: "desc" },
    });

    let nextSecNum = parseInt(issuer.startSecuencial || "1", 10);
    if (lastInvoice) {
      const lastSecNum = parseInt(lastInvoice.secuencial, 10);
      nextSecNum = Math.max(lastSecNum + 1, nextSecNum);
    }
    const activeStartSecuencial = String(nextSecNum).padStart(9, "0");

    if (activeStartSecuencial !== issuer.startSecuencial) {
      await db.issuer.update({
        where: { id: issuer.id },
        data: { startSecuencial: activeStartSecuencial },
      });
      issuer.startSecuencial = activeStartSecuencial;
    }

    // Inspeccionar vigencia del certificado .p12 sin exponer claves
    const signatureInfo = inspectP12Certificate(issuer.firmaElectronica, issuer.codigoSri);

    // No retornar datos confidenciales de la firma ni contraseña
    const safeIssuer = {
      ...issuer,
      password: "****",
      codigoSri: issuer.codigoSri ? "****" : null,
      firmaElectronica: issuer.firmaElectronica ? "CARGADA" : null,
      signatureInfo,
    };

    return NextResponse.json(safeIssuer);
  } catch (error: any) {
    console.error("GET /api/issuer error:", error);
    return NextResponse.json({ error: "Fallo al obtener la configuración del emisor." }, { status: 500 });
  }
}

/**
 * POST /api/issuer
 * Maneja las acciones de registro, inicio de sesión y gestión administrativa SaaS,
 * así como la actualización estándar de configuraciones del emisor.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action } = body;
    const issuerIdHeader = request.headers.get("x-issuer-id");

    // --- ACCIÓN: REGISTRO PÚBLICO ---
    if (action === "register") {
      const {
        ruc,
        nombres,
        apellidos,
        nombreEmpresa,
        razonSocial,
        direccion,
        email,
        celular,
        password,
      } = body;

      const cleanRuc = String(ruc || "").replace(/\D/g, "");
      const displayName = String(razonSocial || nombreEmpresa || nombres || "").trim();
      const cleanEmail = String(email || "").trim().toLowerCase();
      const cleanPassword = String(password || "");

      if (!cleanRuc || cleanRuc.length !== 13 || !displayName || !cleanEmail || cleanPassword.length < 4) {
        return NextResponse.json(
          { error: "Completa RUC (13 dígitos), Nombre o Razón Social, Correo y Contraseña (mínimo 4 caracteres)." },
          { status: 400 }
        );
      }

      // Verificar si el RUC ya existe
      const existing = await db.issuer.findUnique({ where: { ruc: cleanRuc } });
      if (existing) {
        return NextResponse.json({ error: "Este número de RUC ya se encuentra registrado." }, { status: 400 });
      }

      // Derivar campos complementarios automáticamente si el registro fue simplificado
      const nameParts = displayName.split(/\s+/).filter(Boolean);
      const derivedNombres = String(nombres || nameParts.slice(0, Math.max(1, Math.ceil(nameParts.length / 2))).join(" ")).trim();
      const derivedApellidos = String(apellidos || (nameParts.length > 1 ? nameParts.slice(Math.ceil(nameParts.length / 2)).join(" ") : "—")).trim();
      const derivedNombreEmpresa = String(nombreEmpresa || displayName).trim();
      const derivedRazonSocial = String(razonSocial || displayName).trim().toUpperCase();
      const derivedDireccion = String(direccion || "S/N").trim();
      const derivedCelular = String(celular || "").trim();

      // Obtener saldo de cortesía por defecto del SystemConfig
      let sysConfig = await db.systemConfig.findFirst();
      if (!sysConfig) {
        sysConfig = await db.systemConfig.create({
          data: {
            adminPassword: getMasterAdminPassword(),
            adminWhatsapp: "593999999999",
            bankAccounts: "Banco Pichincha - Ahorros: 2200123456 (Beneficiario: Lojafac)",
            defaultBalance: 0,
            pricePerInvoice: 0.10,
            monthlyPlanFee: 30.0,
          },
        });
      }

      const subscriptionEnds = new Date();
      subscriptionEnds.setDate(subscriptionEnds.getDate() + 30);

      const newIssuer = await db.issuer.create({
        data: {
          ruc: cleanRuc,
          nombres: derivedNombres,
          apellidos: derivedApellidos,
          nombreEmpresa: derivedNombreEmpresa,
          razonSocial: derivedRazonSocial,
          direccion: derivedDireccion,
          email: cleanEmail,
          celular: derivedCelular,
          password: hashPassword(cleanPassword),
          status: "ACTIVE",
          planType: "PAY_PER_INVOICE",
          planName: String(body.selectedPlanName || "Pago por Factura"),
          monthlyFee: sysConfig.monthlyPlanFee ?? 30.0,
          balance: 0,
          subscriptionEnds,
          startSecuencial: "000000001",
        },
      });

      // Crear automáticamente el Punto de Emisión 001-001 por defecto
      await db.emissionPoint.create({
        data: {
          issuerId: newIssuer.id,
          establecimiento: "001",
          puntoEmision: "001",
          nombre: "Punto de Venta Principal",
          secuencialInicio: "000000001",
          activo: true,
        }
      });

      const safeIssuer = {
        ...newIssuer,
        password: "****",
      };

      const res = NextResponse.json({ success: true, issuer: safeIssuer });
      return attachSessionCookie(res, { role: "ISSUER", issuerId: newIssuer.id });
    }

    // --- ACCIÓN: INICIO DE SESIÓN DE EMISOR O CAJERO DELEGADO ---
    if (action === "login") {
      const { ruc, email, identifier, password } = body;
      const input = (identifier || ruc || email || "").trim();

      if (!input || !password) {
        return NextResponse.json({ error: "Ingrese su RUC, Correo Electrónico o Usuario de Caja y su contraseña." }, { status: 400 });
      }

      // 1. Intentar buscar como Dueño de Empresa (por RUC o por Correo Electrónico)
      const issuer = await db.issuer.findFirst({
        where: {
          OR: [
            { ruc: input },
            { email: { equals: input } },
          ],
        },
      });

      const issuerCheck = issuer ? verifyPassword(password, issuer.password) : { valid: false, needsRehash: false };
      if (issuer && issuerCheck.valid) {
        if (issuer.status === "SUSPENDED") {
          return NextResponse.json(
            {
              error:
                "Tu cuenta se encuentra suspendida por el administrador o por falta de pago. Comunícate con soporte para reactivar el servicio.",
            },
            { status: 403 }
          );
        }
        if (issuerCheck.needsRehash) {
          await db.issuer.update({
            where: { id: issuer.id },
            data: { password: hashPassword(password) },
          }).catch(() => {});
        }
        const safeIssuer = {
          ...issuer,
          codigoSri: issuer.codigoSri ? "****" : null,
          firmaElectronica: issuer.firmaElectronica ? "CARGADA" : null,
          password: "****",
        };

        const res = NextResponse.json({
          success: true,
          role: "ADMIN",
          issuer: safeIssuer,
        });
        return attachSessionCookie(res, { role: "ISSUER", issuerId: issuer.id });
      }

      // 2. Si no es el dueño, verificar si es un Punto de Emisión (Cajero Delegado)
      const emissionPoint = await db.emissionPoint.findFirst({
        where: {
          username: input.toLowerCase(),
        },
        include: {
          issuer: true,
        }
      });

      if (emissionPoint) {
        if (emissionPoint.issuer?.status === "SUSPENDED") {
          return NextResponse.json(
            {
              error:
                "La cuenta de la empresa se encuentra suspendida por el administrador o por falta de pago. Comunícate con soporte.",
            },
            { status: 403 }
          );
        }
        if (!emissionPoint.activo) {
          return NextResponse.json({ error: "Este punto de emisión se encuentra inactivo o deshabilitado." }, { status: 403 });
        }
        const epCheck = verifyPassword(password, emissionPoint.password);
        if (!epCheck.valid) {
          return NextResponse.json({ error: "Contraseña incorrecta para este punto de emisión." }, { status: 400 });
        }
        if (epCheck.needsRehash) {
          await db.emissionPoint.update({
            where: { id: emissionPoint.id },
            data: { password: hashPassword(password) },
          }).catch(() => {});
        }

        const safeIssuer = {
          ...emissionPoint.issuer,
          codigoSri: emissionPoint.issuer.codigoSri ? "****" : null,
          firmaElectronica: emissionPoint.issuer.firmaElectronica ? "CARGADA" : null,
          password: "****",
        };

        const res = NextResponse.json({
          success: true,
          role: "OPERATOR",
          issuer: safeIssuer,
          emissionPoint: {
            id: emissionPoint.id,
            nombre: emissionPoint.nombre,
            establecimiento: emissionPoint.establecimiento,
            puntoEmision: emissionPoint.puntoEmision,
            username: emissionPoint.username,
            secuencialInicio: emissionPoint.secuencialInicio,
          }
        });
        return attachSessionCookie(res, {
          role: "OPERATOR",
          issuerId: emissionPoint.issuer.id,
          emissionPointId: emissionPoint.id,
        });
      }

      return NextResponse.json({ error: "RUC, Correo, Usuario de Caja o contraseña incorrectos." }, { status: 400 });
    }

    // --- ACCIÓN: LOGIN DE ADMINISTRADOR GENERAL ---
    if (action === "admin-login") {
      const { adminPassword } = body;
      let sysConfig = await db.systemConfig.findFirst();
      if (!sysConfig) {
        sysConfig = await db.systemConfig.create({
          data: {
            adminPassword: getMasterAdminPassword(),
            adminWhatsapp: "593999999999",
            bankAccounts: "Banco Pichincha - Ahorros: 2200123456 (Beneficiario: Lojafac)",
            defaultBalance: 0,
          },
        });
      }

      const isValid = verifyAdminPassword(adminPassword, sysConfig?.adminPassword);

      if (!isValid) {
        return NextResponse.json({ error: "Contraseña de administrador incorrecta." }, { status: 401 });
      }

      const res = NextResponse.json({ success: true, admin: true });
      return attachSessionCookie(res, { role: "SUPERADMIN" });
    }

    // --- ACCIÓN: LISTADO DE EMPRESAS (PARA ADMIN) ---
    if (action === "list") {
      const { adminPassword } = body;
      const sysConfig = await db.systemConfig.findFirst();
      const isValid = isAdminRequest(request, adminPassword, sysConfig?.adminPassword);

      if (!isValid) {
        return NextResponse.json({ error: "Acceso no autorizado para el listado administrativo." }, { status: 401 });
      }

      const companies = await db.issuer.findMany({
        orderBy: { createdAt: "desc" },
      });

      // Mapear de forma segura sin revelar contraseñas o firmas completas
      const safeCompanies = companies.map((c) => ({
        ...c,
        password: "****",
        firmaElectronica: c.firmaElectronica ? "CARGADA" : null,
      }));

      return NextResponse.json({ success: true, companies: safeCompanies });
    }

    // --- ACCIÓN: ACTUALIZAR CONFIGURACIÓN DE MEMBRESÍA (PARA ADMIN) ---
    if (action === "update-status") {
      const {
        adminPassword,
        targetIssuerId,
        status,
        planType,
        planName,
        monthlyFee,
        balanceChange, // Saldo a sumar o restar (positivo o negativo)
        creditsChange, // Cupo de facturas a sumar o restar
        invoiceCredits, // Fijar cupo exacto
        unlimitedInvoices,
        allowMultiEstablishment,
        subscriptionEnds,
        applyBillingPlanId, // Aplicar directamente un BillingPlan del catálogo
        applyAnnualSignature, // Aplicar directamente Firma Electrónica + 1 Año
      } = body;

      const sysConfig = await db.systemConfig.findFirst();
      const isValid = isAdminRequest(request, adminPassword, sysConfig?.adminPassword);

      if (!isValid) {
        return NextResponse.json({ error: "Acceso no autorizado." }, { status: 401 });
      }

      if (!targetIssuerId) {
        return NextResponse.json({ error: "Se requiere el targetIssuerId." }, { status: 400 });
      }

      const targetIssuer = await db.issuer.findUnique({
        where: { id: parseInt(targetIssuerId, 10) },
      });

      if (!targetIssuer) {
        return NextResponse.json({ error: "La empresa objetivo no existe." }, { status: 404 });
      }

      const updatedData: any = {};

      // 1. Aplicar directamente un plan del catálogo dinámico (BillingPlan)
      if (applyBillingPlanId) {
        const plan = await db.billingPlan.findUnique({
          where: { id: parseInt(String(applyBillingPlanId), 10) },
        });
        if (!plan) {
          return NextResponse.json({ error: "El plan seleccionado no existe en el catálogo." }, { status: 404 });
        }

        updatedData.planType = plan.billingType; // PAY_PER_INVOICE | PACKAGE | UNLIMITED
        updatedData.planName = plan.name;
        updatedData.monthlyFee = plan.price;
        updatedData.allowMultiEstablishment = plan.allowMultiEstablishment;
        updatedData.unlimitedInvoices = plan.isUnlimited || plan.billingType === "UNLIMITED";

        if (plan.billingType === "PACKAGE" && !plan.isUnlimited && plan.invoiceLimit > 0) {
          updatedData.invoiceCredits = (targetIssuer.invoiceCredits || 0) + plan.invoiceLimit;
        }

        if (plan.durationDays > 0) {
          const baseDate =
            targetIssuer.subscriptionEnds && new Date(targetIssuer.subscriptionEnds) > new Date()
              ? new Date(targetIssuer.subscriptionEnds)
              : new Date();
          baseDate.setDate(baseDate.getDate() + plan.durationDays);
          updatedData.subscriptionEnds = baseDate;
        }
      } else if (applyAnnualSignature) {
        // 2. Aplicar Firma Electrónica + 1 Año de Facturación
        const includedMonths = sysConfig?.signatureIncludedMonths ?? 12;
        const includedInvoices = sysConfig?.signatureIncludedInvoices ?? 200;
        const isUnlimitedSig = includedInvoices === 0;

        updatedData.planType = "ANNUAL_SIGNATURE";
        updatedData.planName = `Firma Electrónica + ${includedMonths} Meses`;
        updatedData.allowMultiEstablishment = true;
        updatedData.unlimitedInvoices = isUnlimitedSig;
        if (!isUnlimitedSig && includedInvoices > 0) {
          updatedData.invoiceCredits = (targetIssuer.invoiceCredits || 0) + includedInvoices;
        }

        const baseDate =
          targetIssuer.subscriptionEnds && new Date(targetIssuer.subscriptionEnds) > new Date()
            ? new Date(targetIssuer.subscriptionEnds)
            : new Date();
        baseDate.setMonth(baseDate.getMonth() + includedMonths);
        updatedData.subscriptionEnds = baseDate;
      }

      // 3. Ajustes puntuales o manuales
      if (status) updatedData.status = status;
      if (planType) updatedData.planType = planType;
      if (planName !== undefined) updatedData.planName = planName;
      if (monthlyFee !== undefined && monthlyFee !== "") updatedData.monthlyFee = parseFloat(monthlyFee);
      if (subscriptionEnds) updatedData.subscriptionEnds = new Date(subscriptionEnds);
      if (typeof unlimitedInvoices === "boolean") updatedData.unlimitedInvoices = unlimitedInvoices;
      if (typeof allowMultiEstablishment === "boolean") updatedData.allowMultiEstablishment = allowMultiEstablishment;

      if (balanceChange !== undefined && balanceChange !== 0 && balanceChange !== "0") {
        const delta = parseFloat(String(balanceChange));
        if (!isNaN(delta) && delta !== 0) {
          updatedData.balance = Number(((targetIssuer.balance || 0) + delta).toFixed(2));
        }
      }

      if (creditsChange !== undefined && creditsChange !== 0 && creditsChange !== "0") {
        const deltaCred = parseInt(String(creditsChange), 10);
        if (!isNaN(deltaCred) && deltaCred !== 0) {
          updatedData.invoiceCredits = Math.max(0, (targetIssuer.invoiceCredits || 0) + deltaCred);
        }
      } else if (invoiceCredits !== undefined && invoiceCredits !== "") {
        const exactCred = parseInt(String(invoiceCredits), 10);
        if (!isNaN(exactCred) && exactCred >= 0) {
          updatedData.invoiceCredits = exactCred;
        }
      }

      const updated = await db.issuer.update({
        where: { id: targetIssuer.id },
        data: updatedData,
      });

      return NextResponse.json({ success: true, company: { ...updated, password: "****" } });
    }

    // --- ACCIÓN EMISOR: CAMBIAR TIPO DE PLAN ---

    if (action === "switch-plan") {
      if (!issuerIdHeader || issuerIdHeader === "default" || issuerIdHeader === "null") {
        return NextResponse.json({ error: "Acceso no autorizado." }, { status: 401 });
      }

      const activeId = parseInt(issuerIdHeader, 10);
      const activeIssuer = await db.issuer.findUnique({ where: { id: activeId } });
      if (!activeIssuer) {
        return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
      }

      const newPlanType = activeIssuer.planType === "MONTHLY" ? "PAY_PER_INVOICE" : "MONTHLY";
      const updated = await db.issuer.update({
        where: { id: activeId },
        data: { planType: newPlanType },
      });

      return NextResponse.json({ success: true, issuer: { ...updated, password: "****", firmaElectronica: "CARGADA" } });
    }

    // --- ACCIÓN EMISOR: SIMULAR RECARGA INMEDIATA DE SALDO (PRUEBAS) ---
    if (action === "topup-balance") {
      const { monto } = body;
      if (!monto || parseFloat(monto) < 5.0) {
        return NextResponse.json({ error: "El monto mínimo de recarga es de $5.00." }, { status: 400 });
      }

      if (!issuerIdHeader || issuerIdHeader === "default" || issuerIdHeader === "null") {
        return NextResponse.json({ error: "Acceso no autorizado." }, { status: 401 });
      }

      const activeId = parseInt(issuerIdHeader, 10);
      const updated = await db.issuer.update({
        where: { id: activeId },
        data: {
          balance: {
            increment: parseFloat(monto),
          },
        },
      });

      return NextResponse.json({ success: true, issuer: { ...updated, password: "****", firmaElectronica: "CARGADA" } });
    }

    // --- ACCIÓN EMISOR: SIMULAR RENOVACIÓN MENSUAL (PRUEBAS) ---
    if (action === "renew-subscription") {
      if (!issuerIdHeader || issuerIdHeader === "default" || issuerIdHeader === "null") {
        return NextResponse.json({ error: "Acceso no autorizado." }, { status: 401 });
      }

      const activeId = parseInt(issuerIdHeader, 10);
      const activeIssuer = await db.issuer.findUnique({ where: { id: activeId } });
      if (!activeIssuer) {
        return NextResponse.json({ error: "Emisor no encontrado." }, { status: 404 });
      }

      const currentEnds = new Date(activeIssuer.subscriptionEnds);
      const baseDate = currentEnds > new Date() ? currentEnds : new Date();
      baseDate.setDate(baseDate.getDate() + 30);

      const updated = await db.issuer.update({
        where: { id: activeId },
        data: {
          subscriptionEnds: baseDate,
          status: "ACTIVE",
        },
      });

      return NextResponse.json({ success: true, issuer: { ...updated, password: "****", firmaElectronica: "CARGADA" } });
    }

    // --- FLUJO ESTÁNDAR: CREAR O ACTUALIZAR EMISOR LOGUEADO ---
    const {
      id,
      ruc,
      nombres,
      apellidos,
      nombreEmpresa,
      razonSocial,
      direccion,
      email,
      celular,
      establecimiento,
      puntoEmision,
      obligadoContabilidad,
      regimen,
      ambiente,
      firmaElectronica, // Base64
      codigoSri, // Contraseña
      startSecuencial,
      logo, // Base64 del logotipo
    } = body;

    if (!ruc || !nombres || !apellidos || !nombreEmpresa || !razonSocial || !direccion || !email) {
      return NextResponse.json({ error: "Faltan campos obligatorios para guardar el perfil del emisor." }, { status: 400 });
    }

    const cleanEst = String(establecimiento || "001").replace(/\D/g, "").padStart(3, "0").slice(-3);
    const cleanPe = String(puntoEmision || "001").replace(/\D/g, "").padStart(3, "0").slice(-3);
    const parsedSeqNum = parseInt(String(startSecuencial || "1").replace(/\D/g, ""), 10);
    const cleanSeq = String(isNaN(parsedSeqNum) || parsedSeqNum < 1 ? 1 : parsedSeqNum).padStart(9, "0").slice(-9);

    const dataToSave: any = {
      ruc,
      nombres,
      apellidos,
      nombreEmpresa,
      razonSocial,
      direccion,
      email,
      celular,
      establecimiento: cleanEst,
      puntoEmision: cleanPe,
      obligadoContabilidad: !!obligadoContabilidad,
      regimen: regimen || "REGIMEN GENERAL",
      ambiente: parseInt(ambiente || "1", 10),
      startSecuencial: cleanSeq,
    };

    // Solo actualizar firma, contraseña y logo si se cargaron de nuevo
    if (firmaElectronica && firmaElectronica !== "CARGADA") {
      dataToSave.firmaElectronica = firmaElectronica;
    }
    if (codigoSri && codigoSri !== "****") {
      dataToSave.codigoSri = codigoSri;
    }
    if (logo !== undefined) {
      dataToSave.logo = logo || null; // Guardar base64 o limpiar si es nulo
    }

    let savedIssuer;

    // Determinar qué id de emisor actualizar
    let activeId = id ? parseInt(id, 10) : null;
    if (!activeId && issuerIdHeader && issuerIdHeader !== "default" && issuerIdHeader !== "null" && issuerIdHeader !== "undefined") {
      activeId = parseInt(issuerIdHeader, 10);
    }

    if (activeId) {
      savedIssuer = await db.issuer.update({
        where: { id: activeId },
        data: dataToSave,
      });
    } else {
      // Si no hay id, buscar el primer registro o crear uno nuevo
      const existing = await db.issuer.findFirst();
      if (existing) {
        savedIssuer = await db.issuer.update({
          where: { id: existing.id },
          data: dataToSave,
        });
      } else {
        savedIssuer = await db.issuer.create({
          data: dataToSave,
        });
      }
    }

    // --- SINCRONIZACIÓN AUTOMÁTICA CON ESTABLECIMIENTO PRINCIPAL Y PUNTO DE EMISIÓN ---
    let activeEmissionPointId: number | null = null;
    try {
      // 1. Sincronizar Establishment principal
      let mainEst = await db.establishment.findFirst({
        where: { issuerId: savedIssuer.id, esPrincipal: true },
      });
      if (!mainEst) {
        mainEst = await db.establishment.findFirst({
          where: { issuerId: savedIssuer.id, codigo: cleanEst },
        });
      }

      if (mainEst) {
        // Evitar conflicto de código único si ya existe otro establecimiento con cleanEst
        const conflictEst =
          mainEst.codigo !== cleanEst
            ? await db.establishment.findFirst({ where: { issuerId: savedIssuer.id, codigo: cleanEst } })
            : null;

        mainEst = await db.establishment.update({
          where: { id: mainEst.id },
          data: {
            ...(conflictEst ? {} : { codigo: cleanEst }),
            puntoEmision: cleanPe,
            nombreComercial: savedIssuer.nombreEmpresa,
            razonSocial: savedIssuer.razonSocial,
            direccion: savedIssuer.direccion,
            direccionMatriz: savedIssuer.direccion,
            email: savedIssuer.email,
            telefono: savedIssuer.celular || null,
            obligadoContabilidad: savedIssuer.obligadoContabilidad,
            regimen: savedIssuer.regimen,
            ambiente: savedIssuer.ambiente,
            startSecuencial: cleanSeq,
            ...(logo !== undefined ? { logo: logo || null } : {}),
          },
        });
      } else {
        mainEst = await db.establishment.create({
          data: {
            issuerId: savedIssuer.id,
            codigo: cleanEst,
            puntoEmision: cleanPe,
            nombreComercial: savedIssuer.nombreEmpresa,
            razonSocial: savedIssuer.razonSocial,
            direccion: savedIssuer.direccion,
            direccionMatriz: savedIssuer.direccion,
            email: savedIssuer.email,
            telefono: savedIssuer.celular || null,
            obligadoContabilidad: savedIssuer.obligadoContabilidad,
            regimen: savedIssuer.regimen,
            ambiente: savedIssuer.ambiente,
            startSecuencial: cleanSeq,
            logo: savedIssuer.logo || null,
            esPrincipal: true,
            activo: true,
          },
        });
      }

      // 2. Sincronizar EmissionPoint con (cleanEst, cleanPe, cleanSeq)
      const exactPoint = await db.emissionPoint.findFirst({
        where: {
          issuerId: savedIssuer.id,
          establecimiento: cleanEst,
          puntoEmision: cleanPe,
        },
      });

      if (exactPoint) {
        const updatedPt = await db.emissionPoint.update({
          where: { id: exactPoint.id },
          data: {
            secuencialInicio: cleanSeq,
            establishmentId: mainEst.id,
            activo: true,
          },
        });
        activeEmissionPointId = updatedPt.id;
      } else {
        // Si solo existe un punto inicial sin facturas emitidas, actualizarlo en lugar de dejar un 001-001 fantasma
        const allPoints = await db.emissionPoint.findMany({
          where: { issuerId: savedIssuer.id },
          include: { _count: { select: { invoices: true } } },
          orderBy: { id: "asc" },
        });

        if (allPoints.length === 1 && allPoints[0]._count.invoices === 0) {
          const updatedPt = await db.emissionPoint.update({
            where: { id: allPoints[0].id },
            data: {
              establecimiento: cleanEst,
              puntoEmision: cleanPe,
              secuencialInicio: cleanSeq,
              establishmentId: mainEst.id,
              activo: true,
            },
          });
          activeEmissionPointId = updatedPt.id;
        } else {
          const createdPt = await db.emissionPoint.create({
            data: {
              issuerId: savedIssuer.id,
              establishmentId: mainEst.id,
              establecimiento: cleanEst,
              puntoEmision: cleanPe,
              nombre: `Punto de Emisión ${cleanEst}-${cleanPe}`,
              secuencialInicio: cleanSeq,
              activo: true,
            },
          });
          activeEmissionPointId = createdPt.id;
        }
      }
    } catch (syncErr) {
      console.error("Advertencia sincronizando Establishment/EmissionPoint:", syncErr);
    }

    const safeIssuer = {
      ...savedIssuer,
      codigoSri: savedIssuer.codigoSri ? "****" : null,
      firmaElectronica: savedIssuer.firmaElectronica ? "CARGADA" : null,
      password: "****",
    };

    return NextResponse.json({ success: true, issuer: safeIssuer, activeEmissionPointId });
  } catch (error: any) {
    console.error("POST /api/issuer error:", error);
    return NextResponse.json({ error: `Fallo al guardar la configuración: ${error.message || error}` }, { status: 500 });
  }
}

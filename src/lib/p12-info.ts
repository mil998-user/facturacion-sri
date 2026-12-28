import forge from "node-forge";

export interface P12SignatureInfo {
  status: "OK" | "EXPIRING_SOON" | "EXPIRED" | "MISSING" | "INVALID_PASSWORD";
  commonName?: string;
  issuerName?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
}

/**
 * Inspecciona un certificado .p12 en Base64 para extraer titular, entidad emisora y fecha de vencimiento.
 */
export function inspectP12Certificate(
  p12Base64?: string | null,
  password?: string | null
): P12SignatureInfo {
  if (!p12Base64) {
    return { status: "MISSING" };
  }

  try {
    const cleanB64 = p12Base64.includes(",") ? p12Base64.split(",")[1] : p12Base64;
    const p12Der = forge.util.decode64(cleanB64);
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || "");

    const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
    let bestCert: forge.pki.Certificate | null = null;

    // Preferir el certificado hoja (el que no es CA o el último válido)
    for (const bag of certBags) {
      if (!bag.cert) continue;
      const bc = bag.cert.getExtension("basicConstraints") as any;
      if (!bc?.cA) {
        bestCert = bag.cert;
        break;
      }
      if (!bestCert) bestCert = bag.cert;
    }

    if (!bestCert) {
      return { status: "INVALID_PASSWORD" };
    }

    const cnAttr = bestCert.subject.getField("CN");
    const issuerOrgAttr = bestCert.issuer.getField("O") || bestCert.issuer.getField("CN");
    const validFrom = bestCert.validity.notBefore;
    const validTo = bestCert.validity.notAfter;
    const daysRemaining = Math.ceil((validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    const status: P12SignatureInfo["status"] =
      daysRemaining < 0 ? "EXPIRED" : daysRemaining <= 30 ? "EXPIRING_SOON" : "OK";

    return {
      status,
      commonName: cnAttr ? String(cnAttr.value) : undefined,
      issuerName: issuerOrgAttr ? String(issuerOrgAttr.value) : undefined,
      validFrom: validFrom.toISOString(),
      validTo: validTo.toISOString(),
      daysRemaining,
    };
  } catch {
    return { status: "INVALID_PASSWORD" };
  }
}

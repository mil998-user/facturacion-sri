"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Copy, Lock, ShieldCheck, Upload } from "lucide-react";
import { StoreHeader } from "@/components/StoreHeader";
import { useCart } from "@/context/CartContext";
import { uploadImageMedia } from "@/lib/mediaUpload";

interface BankAccount {
  id: number;
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  identificacionTitular?: string | null;
  qrCode?: string | null;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, total, hasSignatureInCart, clearCart } = useCart();

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [customer, setCustomer] = useState({
    ruc: "",
    razonSocial: "",
    email: "",
    celular: "",
    direccion: "",
    password: "",
  });

  const [payment, setPayment] = useState({
    bancoDestino: "",
    referencia: "",
    comprobanteBase64: "",
    cedulaFrontalBase64: "",
    cedulaPosteriorBase64: "",
  });

  useEffect(() => {
    fetch("/api/bank-accounts")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setBankAccounts(data);
          setPayment((prev) => ({
            ...prev,
            bancoDestino: prev.bancoDestino || `${data[0].banco} - ${data[0].numeroCuenta}`,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleCopy = (acc: BankAccount) => {
    navigator.clipboard?.writeText(acc.numeroCuenta);
    setCopiedId(acc.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleFile = async (
    field: "comprobanteBase64" | "cedulaFrontalBase64" | "cedulaPosteriorBase64",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingField(field);
    try {
      const folder = field === "comprobanteBase64" ? "comprobantes" : "cedulas";
      const { url } = await uploadImageMedia(file, folder, 4);
      setPayment((prev) => ({ ...prev, [field]: url }));
    } catch (err: any) {
      setErrorMsg(err.message || "Error al subir la imagen.");
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      setErrorMsg("Tu carrito está vacío.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer,
          payment,
          items: cart.map((item) => ({
            kind: item.kind,
            planId: item.planId,
            amount: item.amount || item.price,
            tipoPersona: item.tipoPersona,
            vigenciaAnios: item.vigenciaAnios,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "No se pudo completar el pedido.");
        return;
      }

      const itemsSummary = cart
        .map((i) => `${i.title} ($${(i.kind === "TOPUP" ? i.amount || i.price : i.price).toFixed(2)})`)
        .join(", ");

      sessionStorage.setItem(
        "lojafac_last_order",
        JSON.stringify({
          orderCode: data.orderCode,
          total: data.total,
          ruc: data.ruc,
          isNewAccount: data.isNewAccount,
          referencia: payment.referencia,
          itemsSummary,
        })
      );

      clearCart();
      router.push("/checkout/confirmacion");
    } catch {
      setErrorMsg("Error de conexión al procesar tu compra.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-zinc-950 flex flex-col">
      <StoreHeader activePath="checkout" />

      <main className="max-w-6xl w-full mx-auto px-5 sm:px-6 py-10 flex-1 space-y-6">
        <div>
          <Link
            href="/carrito"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Volver al carrito
          </Link>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950">Finalizar compra</h1>
        </div>

        {cart.length === 0 ? (
          <div className="bg-white rounded-2xl border border-zinc-200 p-12 text-center space-y-4">
            <p className="text-sm font-medium text-zinc-900">No hay servicios en tu carrito para pagar.</p>
            <Link
              href="/tienda"
              className="inline-flex items-center gap-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium px-5 py-2.5 rounded-xl"
            >
              Ir a la tienda
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* COLUMNA IZQUIERDA: FORMULARIO */}
            <div className="lg:col-span-8 space-y-6">
              {errorMsg && (
                <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* Paso 1: Datos de cliente y acceso */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4">
                <h2 className="text-sm font-semibold text-zinc-950">1. Datos de facturación y cuenta</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">RUC o Cédula *</label>
                    <input
                      type="text"
                      required
                      maxLength={13}
                      value={customer.ruc}
                      onChange={(e) => setCustomer({ ...customer, ruc: e.target.value.replace(/\D/g, "") })}
                      placeholder="1104759574001"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Número de WhatsApp *</label>
                    <input
                      type="text"
                      required
                      value={customer.celular}
                      onChange={(e) => setCustomer({ ...customer, celular: e.target.value })}
                      placeholder="0999999999"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm tabular-nums focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Nombre completo o Razón Social *</label>
                    <input
                      type="text"
                      required
                      value={customer.razonSocial}
                      onChange={(e) => setCustomer({ ...customer, razonSocial: e.target.value })}
                      placeholder="Ej. Comercial Loja S.A."
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Correo electrónico *</label>
                    <input
                      type="email"
                      required
                      value={customer.email}
                      onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                      placeholder="correo@empresa.com"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Contraseña de acceso *</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={customer.password}
                      onChange={(e) => setCustomer({ ...customer, password: e.target.value })}
                      placeholder="Mínimo 4 caracteres"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Dirección / Ciudad</label>
                    <input
                      type="text"
                      value={customer.direccion}
                      onChange={(e) => setCustomer({ ...customer, direccion: e.target.value })}
                      placeholder="Ej. Av. Universitaria, Loja"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>
              </div>

              {/* Paso 2: Pago y Documentos */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-5">
                <h2 className="text-sm font-semibold text-zinc-950">
                  2. Transferencia bancaria y documentos ({total.toFixed(2)} USD)
                </h2>

                {bankAccounts.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {bankAccounts.map((acc) => {
                      const label = `${acc.banco} - ${acc.numeroCuenta}`;
                      const selected = payment.bancoDestino === label;
                      return (
                        <div
                          key={acc.id}
                          onClick={() => setPayment({ ...payment, bancoDestino: label })}
                          className={`rounded-xl border p-3.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                            selected ? "border-zinc-950 bg-zinc-50" : "border-zinc-200 hover:border-zinc-400"
                          }`}
                        >
                          <div className="text-xs space-y-0.5">
                            <p className="font-semibold text-zinc-950">
                              {acc.banco} · {acc.tipoCuenta}
                            </p>
                            <p className="font-mono font-semibold text-zinc-900 tabular-nums">{acc.numeroCuenta}</p>
                            <p className="text-zinc-500">{acc.titular}</p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(acc);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 cursor-pointer shrink-0"
                          >
                            {copiedId === acc.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Banco al que transferiste *</label>
                    <input
                      type="text"
                      required
                      value={payment.bancoDestino}
                      onChange={(e) => setPayment({ ...payment, bancoDestino: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">N° Comprobante / Referencia *</label>
                    <input
                      type="text"
                      required
                      value={payment.referencia}
                      onChange={(e) => setPayment({ ...payment, referencia: e.target.value })}
                      placeholder="Ej. 89123456"
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-sm font-mono focus:outline-none focus:border-zinc-950"
                    />
                  </div>
                </div>

                {/* Comprobante de pago */}
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                    Foto / Captura del comprobante de pago {hasSignatureInCart ? "*" : "(Opcional)"}
                  </label>
                  <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-700 cursor-pointer transition">
                    <span className="inline-flex items-center gap-2">
                      <Upload className="w-4 h-4 text-zinc-500" />
                      {uploadingField === "comprobanteBase64"
                        ? "Subiendo a la nube..."
                        : payment.comprobanteBase64
                        ? "Comprobante adjuntado correctamente ✓"
                        : "Seleccionar imagen del comprobante"}
                    </span>
                    {payment.comprobanteBase64 && (
                      <img src={payment.comprobanteBase64} alt="Pago" className="w-10 h-10 rounded-md object-cover border border-zinc-200" />
                    )}
                    <input type="file" accept="image/*" onChange={(e) => handleFile("comprobanteBase64", e)} className="hidden" />
                  </label>
                </div>

                {/* Cédula ambos lados si lleva Firma Electrónica */}
                {hasSignatureInCart && (
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-zinc-950">
                        Documentos requeridos para tu Firma Electrónica *
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Sube fotos legibles de tu cédula por ambos lados (frontal y posterior).
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { field: "cedulaFrontalBase64" as const, label: "Foto Cédula (Frontal) *", done: "Cédula Frontal ✓" },
                        { field: "cedulaPosteriorBase64" as const, label: "Foto Cédula (Posterior) *", done: "Cédula Posterior ✓" },
                      ].map((doc) => (
                        <label
                          key={doc.field}
                          className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer transition text-center"
                        >
                          {payment[doc.field] ? (
                            <img src={payment[doc.field]} alt={doc.label} className="w-full h-24 object-cover rounded-lg border border-zinc-200" />
                          ) : (
                            <Upload className="w-4 h-4 text-zinc-400" />
                          )}
                          <span>
                            {uploadingField === doc.field ? "Subiendo..." : payment[doc.field] ? doc.done : doc.label}
                          </span>
                          <input type="file" accept="image/*" onChange={(e) => handleFile(doc.field, e)} className="hidden" />
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* COLUMNA DERECHA: RESUMEN FIJO */}
            <aside className="lg:col-span-4 bg-white rounded-2xl border border-zinc-200 p-6 space-y-5 sticky top-24">
              <h2 className="text-sm font-semibold text-zinc-950">Resumen de tu compra</h2>
              <div className="divide-y divide-zinc-100">
                {cart.map((item) => {
                  const p = item.kind === "TOPUP" ? item.amount || item.price : item.price;
                  return (
                    <div key={item.uid} className="py-3 flex justify-between gap-3 text-xs">
                      <div>
                        <p className="font-medium text-zinc-900">{item.title}</p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">{item.subtitle}</p>
                      </div>
                      <span className="font-semibold text-zinc-950 tabular-nums shrink-0">${p.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-zinc-200 flex justify-between items-baseline text-sm font-semibold text-zinc-950">
                <span>Total a pagar</span>
                <span className="text-xl tabular-nums">${total.toFixed(2)} USD</span>
              </div>

              <button
                type="submit"
                disabled={submitting || Boolean(uploadingField)}
                className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer tabular-nums"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? "Procesando pedido..." : `Confirmar compra ($${total.toFixed(2)})`}</span>
              </button>

              <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Activación inmediata al aprobarse tu pago
              </p>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}

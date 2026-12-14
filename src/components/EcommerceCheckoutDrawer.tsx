"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  X,
  ShoppingBag,
  Trash2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Check,
  Upload,
  MessageCircle,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { uploadImageMedia } from "@/lib/mediaUpload";

export interface CartItem {
  uid: string;
  kind: "PLAN" | "TOPUP" | "SIGNATURE";
  title: string;
  subtitle: string;
  price: number;
  planId?: number;
  amount?: number;
  tipoPersona?: "NATURAL" | "JURIDICA";
  vigenciaAnios?: 1 | 2 | 3 | 4 | 5;
}

interface BankAccount {
  id: number;
  banco: string;
  tipoCuenta: string;
  numeroCuenta: string;
  titular: string;
  identificacionTitular?: string | null;
  qrCode?: string | null;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onRemoveItem: (uid: string) => void;
  onUpdateTopupAmount: (uid: string, amount: number) => void;
  onClearCart: () => void;
  whatsappNumber: string;
  brandName: string;
}

export function EcommerceCheckoutDrawer({
  isOpen,
  onClose,
  cart,
  onRemoveItem,
  onUpdateTopupAmount,
  onClearCart,
  whatsappNumber,
  brandName,
}: Props) {
  const [step, setStep] = useState<"cart" | "checkout" | "success">("cart");
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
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

  const hasSignatureInCart = cart.some((i) => i.kind === "SIGNATURE");

  const [orderResult, setOrderResult] = useState<{
    orderCode: string;
    total: number;
    ruc: string;
    isNewAccount: boolean;
    itemsSummary: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen]);

  useEffect(() => {
    if (cart.length > 0 && step === "success") {
      setStep("cart");
    }
  }, [cart.length]);

  if (!isOpen) return null;

  const total = cart.reduce((sum, item) => sum + (item.kind === "TOPUP" ? item.amount || item.price : item.price), 0);

  const handleCopyAccount = (acc: BankAccount) => {
    navigator.clipboard?.writeText(acc.numeroCuenta);
    setCopiedId(acc.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleFileUpload = async (
    field: "comprobanteBase64" | "cedulaFrontalBase64" | "cedulaPosteriorBase64",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const folder = field === "comprobanteBase64" ? "comprobantes" : "cedulas";
      const { url } = await uploadImageMedia(file, folder, 4);
      setPayment((prev) => ({ ...prev, [field]: url }));
    } catch (err: any) {
      setErrorMsg(err.message || "Error al subir la imagen.");
    }
  };

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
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

      const itemsSummary = cart.map((i) => `${i.title} ($${(i.kind === "TOPUP" ? i.amount || i.price : i.price).toFixed(2)})`).join(", ");
      setOrderResult({
        orderCode: data.orderCode,
        total: data.total,
        ruc: data.ruc,
        isNewAccount: data.isNewAccount,
        itemsSummary,
      });
      onClearCart();
      setStep("success");
    } catch {
      setErrorMsg("Error de conexión al procesar tu pedido.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = orderResult
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hola ${brandName}, acabo de realizar el pedido #${orderResult.orderCode} por $${orderResult.total.toFixed(2)} (${orderResult.itemsSummary}). RUC: ${orderResult.ruc}. Comprobante: ${payment.referencia}.`
      )}`
    : "#";

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-zinc-950/60 backdrop-blur-[2px]">
      <div className="bg-white w-full max-w-xl h-full flex flex-col shadow-2xl border-l border-zinc-200">
        {/* Header del Drawer */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                {step === "cart"
                  ? "Tu carrito de compra"
                  : step === "checkout"
                  ? "Finalizar compra"
                  : "Pedido recibido"}
              </h2>
              <p className="text-[11px] text-zinc-500">
                {step === "cart" && `${cart.length} servicio(s) seleccionado(s)`}
                {step === "checkout" && "Paso 2 de 2 · Datos y pago por transferencia"}
                {step === "success" && "Activación inmediata tras verificación"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido Scrollable */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* PASO 1: CARRITO */}
          {step === "cart" && (
            <div className="space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 flex items-center justify-center mx-auto text-zinc-400">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-zinc-900">Tu carrito está vacío</p>
                  <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                    Agrega un plan de facturación o tu firma electrónica con 1 año incluido para comenzar.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((item) => {
                      const itemPrice = item.kind === "TOPUP" ? item.amount || item.price : item.price;
                      return (
                        <div
                          key={item.uid}
                          className="rounded-xl border border-zinc-200 p-4 bg-white flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                                {item.kind === "SIGNATURE"
                                  ? "Firma Electrónica + Facturación"
                                  : item.kind === "TOPUP"
                                  ? "Recarga Billetera"
                                  : "Plan de Facturación"}
                              </span>
                              <h3 className="text-sm font-semibold text-zinc-950 mt-0.5">{item.title}</h3>
                              <p className="text-xs text-zinc-500 mt-0.5">{item.subtitle}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold text-zinc-950 tabular-nums">
                                ${itemPrice.toFixed(2)}
                              </p>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.uid)}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Quitar
                              </button>
                            </div>
                          </div>

                          {item.kind === "TOPUP" && (
                            <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-zinc-600">Monto de recarga:</span>
                              <div className="flex items-center gap-1.5">
                                {[5, 10, 20, 50].map((amt) => (
                                  <button
                                    key={amt}
                                    type="button"
                                    onClick={() => onUpdateTopupAmount(item.uid, amt)}
                                    className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-nums border cursor-pointer transition ${
                                      itemPrice === amt
                                        ? "bg-zinc-950 text-white border-zinc-950"
                                        : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-400"
                                    }`}
                                  >
                                    ${amt}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-zinc-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-medium">${total.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-zinc-600">
                      <span>Activación</span>
                      <span className="text-emerald-700 font-medium">Inmediata al aprobar pago</span>
                    </div>
                    <div className="pt-2 border-t border-zinc-200 flex justify-between items-baseline text-sm font-semibold text-zinc-950">
                      <span>Total a pagar</span>
                      <span className="text-lg tabular-nums">${total.toFixed(2)} USD</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* PASO 2: CHECKOUT (DATOS + TRANSFERENCIA) */}
          {step === "checkout" && (
            <form id="ecommerce-checkout-form" onSubmit={handleCompleteOrder} className="space-y-6">
              {errorMsg && (
                <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* 1. Datos de Facturación y Cuenta */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  1. Tus datos y acceso a la plataforma
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Celular / WhatsApp *</label>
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
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Nombre Completo o Razón Social *
                    </label>
                    <input
                      type="text"
                      required
                      value={customer.razonSocial}
                      onChange={(e) => setCustomer({ ...customer, razonSocial: e.target.value })}
                      placeholder="Ej. Comercial Loja S.A. / Juan Pérez"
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
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Contraseña de acceso *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={customer.password}
                      onChange={(e) => setCustomer({ ...customer, password: e.target.value })}
                      placeholder="Mín. 4 caracteres"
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
                <p className="text-[11px] text-zinc-500">
                  Si ya tienes cuenta con este RUC, el pedido se vinculará automáticamente. Si eres nuevo, tu cuenta se creará al instante.
                </p>
              </div>

              {/* 2. Cuentas Bancarias y Pago */}
              <div className="space-y-3 pt-4 border-t border-zinc-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    2. Transferencia bancaria · Total ${total.toFixed(2)}
                  </h3>
                </div>

                {bankAccounts.length > 0 && (
                  <div className="space-y-2.5">
                    {bankAccounts.map((acc) => {
                      const label = `${acc.banco} - ${acc.numeroCuenta}`;
                      const isSelected = payment.bancoDestino === label;
                      return (
                        <div
                          key={acc.id}
                          onClick={() => setPayment({ ...payment, bancoDestino: label })}
                          className={`rounded-xl border p-3.5 cursor-pointer transition flex items-start justify-between gap-3 ${
                            isSelected ? "border-zinc-950 bg-zinc-50" : "border-zinc-200 bg-white hover:border-zinc-400"
                          }`}
                        >
                          <div className="text-xs space-y-0.5">
                            <p className="font-semibold text-zinc-950">
                              {acc.banco} · {acc.tipoCuenta}
                            </p>
                            <p className="font-mono font-semibold text-zinc-900 tabular-nums">{acc.numeroCuenta}</p>
                            <p className="text-zinc-500">{acc.titular}</p>
                            {acc.identificacionTitular && (
                              <p className="text-[11px] text-zinc-400 font-mono">CI/RUC: {acc.identificacionTitular}</p>
                            )}
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyAccount(acc);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                            >
                              {copiedId === acc.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" /> Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> Copiar
                                </>
                              )}
                            </button>
                            {acc.qrCode && (
                              <img
                                src={acc.qrCode}
                                alt="QR Pago"
                                className="w-16 h-16 rounded-lg border border-zinc-200 object-contain bg-white p-0.5"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Banco al que transferiste *</label>
                    <input
                      type="text"
                      required
                      value={payment.bancoDestino}
                      onChange={(e) => setPayment({ ...payment, bancoDestino: e.target.value })}
                      placeholder="Ej. Banco de Loja"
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
                  <div className="sm:col-span-2 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Comprobante de pago {hasSignatureInCart ? "*" : "(Opcional)"}
                      </label>
                      <label className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-medium text-zinc-700 cursor-pointer transition">
                        <span className="inline-flex items-center gap-2">
                          <Upload className="w-4 h-4 text-zinc-500" />
                          {payment.comprobanteBase64 ? "Comprobante de pago adjuntado" : "Subir foto o captura del pago"}
                        </span>
                        {payment.comprobanteBase64 && (
                          <img src={payment.comprobanteBase64} alt="Comprobante" className="w-9 h-9 rounded-md object-cover border border-zinc-200" />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileUpload("comprobanteBase64", e)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {hasSignatureInCart && (
                      <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">
                            Requisitos para tramitar tu Firma Electrónica *
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Sube fotos claras de tu cédula por ambos lados (frontal y posterior).
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer transition text-center">
                            {payment.cedulaFrontalBase64 ? (
                              <img src={payment.cedulaFrontalBase64} alt="Cédula frontal" className="w-full h-20 object-cover rounded-lg border border-zinc-200" />
                            ) : (
                              <Upload className="w-4 h-4 text-zinc-400" />
                            )}
                            <span className="text-[11px]">
                              {payment.cedulaFrontalBase64 ? "Cédula Frontal ✓" : "Foto Cédula (Frontal) *"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFileUpload("cedulaFrontalBase64", e)}
                              className="hidden"
                            />
                          </label>

                          <label className="flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 cursor-pointer transition text-center">
                            {payment.cedulaPosteriorBase64 ? (
                              <img src={payment.cedulaPosteriorBase64} alt="Cédula posterior" className="w-full h-20 object-cover rounded-lg border border-zinc-200" />
                            ) : (
                              <Upload className="w-4 h-4 text-zinc-400" />
                            )}
                            <span className="text-[11px]">
                              {payment.cedulaPosteriorBase64 ? "Cédula Posterior ✓" : "Foto Cédula (Posterior) *"}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFileUpload("cedulaPosteriorBase64", e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* PASO 3: CONFIRMACIÓN */}
          {step === "success" && orderResult && (
            <div className="py-8 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
                  Pedido registrado · #{orderResult.orderCode}
                </p>
                <h3 className="text-xl font-semibold text-zinc-950 mt-1">¡Gracias por tu compra!</h3>
                <p className="text-xs text-zinc-600 mt-1.5 max-w-sm mx-auto">
                  {orderResult.isNewAccount
                    ? `Creamos tu cuenta con el RUC ${orderResult.ruc}. Apenas verifiquemos tu pago, tu servicio quedará activo de inmediato.`
                    : `Vinculamos tu pedido a tu cuenta RUC ${orderResult.ruc}. Apenas verifiquemos tu pago, se activará de inmediato.`}
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Orden</span>
                  <span className="font-mono font-semibold text-zinc-950">#{orderResult.orderCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Detalle</span>
                  <span className="font-medium text-zinc-900 text-right max-w-[240px]">{orderResult.itemsSummary}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-zinc-200 font-semibold text-zinc-950">
                  <span>Total reportado</span>
                  <span className="tabular-nums">${orderResult.total.toFixed(2)} USD</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar confirmación por WhatsApp (Activación rápida)
                </a>
                <Link
                  href="/auth?tab=login"
                  className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition"
                >
                  <span>Iniciar sesión en mi cuenta</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Footer del Drawer */}
        {step !== "success" && (
          <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 shrink-0 space-y-3">
            {step === "cart" ? (
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  setErrorMsg(null);
                  setStep("checkout");
                }}
                className="w-full py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-40 cursor-pointer tabular-nums"
              >
                <span>Continuar al pago (${total.toFixed(2)})</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep("cart")}
                  className="px-4 py-3 rounded-xl bg-white border border-zinc-300 hover:bg-zinc-100 text-zinc-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Volver
                </button>
                <button
                  type="submit"
                  form="ecommerce-checkout-form"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer tabular-nums"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{submitting ? "Procesando pedido..." : `Confirmar compra ($${total.toFixed(2)})`}</span>
                </button>
              </div>
            )}
            <p className="text-[11px] text-zinc-500 text-center flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Compra directa segura · Soporte inmediato por WhatsApp
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

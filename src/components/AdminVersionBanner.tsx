"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, RefreshCw, GitCommit, ExternalLink, Server } from "lucide-react";

interface VersionPayload {
  status: "up_to_date" | "update_pending" | "unknown";
  running: {
    version: string;
    releaseCode: string;
    releaseTitle: string;
    commit: string;
    buildTime: string;
    nodeEnv: string;
  };
  github: {
    sha: string;
    shortSha: string;
    message: string;
    date: string;
    author: string;
    url: string;
  } | null;
  githubError?: string | null;
  checkedAt: string;
}

interface Props {
  getApiUrl: (endpoint: string) => string;
}

function formatEcuadorDate(iso?: string) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-EC", {
    timeZone: "America/Guayaquil",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminVersionBanner({ getApiUrl }: Props) {
  const [info, setInfo] = useState<VersionPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const checkVersion = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/admin/version"), { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInfo(data);
      }
    } catch (err) {
      console.error("Error consultando versión:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkVersion();
  }, []);

  if (!info) return null;

  const isUpToDate = info.status === "up_to_date";
  const isPending = info.status === "update_pending";

  return (
    <div className="mb-5 bg-white border border-zinc-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        {/* Semáforo de estado */}
        {isUpToDate ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Actualizado (última versión en línea)
          </span>
        ) : isPending ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold shrink-0">
            <Clock className="w-3.5 h-3.5" />
            Actualización pendiente en Dokploy
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200 text-[11px] font-semibold shrink-0">
            <Server className="w-3.5 h-3.5" />
            Versión en línea
          </span>
        )}

        {/* Info del servidor en ejecución */}
        <div className="text-xs text-zinc-600 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <span className="text-zinc-400">En línea:</span>
            <strong className="font-mono text-zinc-950">v{info.running.version}</strong>
            <span className="font-mono text-[11px] text-zinc-500">({info.running.commit})</span>
          </span>
          <span className="text-zinc-300 hidden sm:inline">·</span>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            Compilado: <strong className="text-zinc-700">{formatEcuadorDate(info.running.buildTime)}</strong>
          </span>

          {info.github && (
            <>
              <span className="text-zinc-300 hidden md:inline">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                <GitCommit className="w-3.5 h-3.5 text-zinc-400" />
                <span>GitHub main:</span>
                <a
                  href={info.github.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-semibold text-zinc-900 hover:underline inline-flex items-center gap-0.5"
                  title={info.github.message}
                >
                  {info.github.shortSha}
                  <ExternalLink className="w-3 h-3 text-zinc-400" />
                </a>
                <span className="hidden xl:inline text-zinc-500 truncate max-w-[260px]">
                  — {info.github.message}
                </span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Botón Verificar ahora */}
      <button
        type="button"
        onClick={checkVersion}
        disabled={loading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-700 hover:text-zinc-950 text-[11px] font-medium transition disabled:opacity-50 cursor-pointer shrink-0"
        title="Volver a comprobar si Dokploy ya desplegó la última versión"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        <span>{loading ? "Verificando..." : "Verificar ahora"}</span>
      </button>
    </div>
  );
}

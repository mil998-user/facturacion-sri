import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { APP_VERSION_INFO } from "@/lib/appVersion";

const SERVER_STARTED_AT = new Date().toISOString();

function readBuildTime(): string {
  try {
    const buildTimePath = path.join(process.cwd(), ".build-time");
    if (fs.existsSync(buildTimePath)) {
      const content = fs.readFileSync(buildTimePath, "utf8").trim();
      if (content) return content;
    }
  } catch {
    // ignore
  }
  return process.env.APP_BUILD_TIME || SERVER_STARTED_AT;
}

function readRunningCommit(): string {
  const envCommit =
    process.env.SOURCE_COMMIT ||
    process.env.GIT_COMMIT_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.DOKPLOY_COMMIT ||
    "";
  if (envCommit) return envCommit.trim().slice(0, 7);

  // En desarrollo local o si .git existe, leer HEAD
  try {
    const headPath = path.join(process.cwd(), ".git", "HEAD");
    if (fs.existsSync(headPath)) {
      const head = fs.readFileSync(headPath, "utf8").trim();
      if (head.startsWith("ref:")) {
        const refRel = head.replace(/^ref:\s*/, "");
        const refPath = path.join(process.cwd(), ".git", refRel);
        if (fs.existsSync(refPath)) {
          return fs.readFileSync(refPath, "utf8").trim().slice(0, 7);
        }
      } else if (head.length >= 7) {
        return head.slice(0, 7);
      }
    }
  } catch {
    // ignore
  }

  return APP_VERSION_INFO.releaseCode;
}

/**
 * GET /api/admin/version
 * Informa la versión y fecha de compilación en ejecución en el servidor
 * y la compara en vivo con el último commit de GitHub (main).
 */
export async function GET() {
  try {
    const runningCommit = readRunningCommit();
    const buildTime = readBuildTime();

    let githubInfo: {
      sha: string;
      shortSha: string;
      message: string;
      date: string;
      author: string;
      url: string;
    } | null = null;
    let githubError: string | null = null;

    try {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "Lojafac-SRI-VersionCheck",
      };
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const ghRes = await fetch(
        `https://api.github.com/repos/${APP_VERSION_INFO.githubOwner}/${APP_VERSION_INFO.githubRepo}/commits/${APP_VERSION_INFO.githubBranch}`,
        {
          headers,
          cache: "no-store",
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);

      if (ghRes.ok) {
        const gh = await ghRes.json();
        githubInfo = {
          sha: String(gh.sha || ""),
          shortSha: String(gh.sha || "").slice(0, 7),
          message: String(gh.commit?.message || "").split("\n")[0],
          date: String(gh.commit?.committer?.date || gh.commit?.author?.date || ""),
          author: String(gh.commit?.author?.name || ""),
          url: String(gh.html_url || ""),
        };
      } else {
        githubError = ghRes.status === 404 ? "Repositorio privado o no accesible sin token" : `GitHub HTTP ${ghRes.status}`;
      }
    } catch {
      githubError = "No se pudo consultar GitHub en este momento";
    }

    // Determinar estado: actualizado vs pendiente
    let status: "up_to_date" | "update_pending" | "unknown" = "unknown";
    if (githubInfo) {
      const sameCommit =
        runningCommit.length === 7 &&
        githubInfo.shortSha.toLowerCase() === runningCommit.toLowerCase();

      // Si Dokploy no pasó el hash del commit, comparar fecha del build vs fecha del último commit en GitHub
      const buildDateMs = Date.parse(buildTime);
      const ghDateMs = Date.parse(githubInfo.date);
      const builtAfterLatestCommit =
        !isNaN(buildDateMs) && !isNaN(ghDateMs) && buildDateMs >= ghDateMs - 60_000;

      if (sameCommit || builtAfterLatestCommit) {
        status = "up_to_date";
      } else {
        status = "update_pending";
      }
    }

    return NextResponse.json({
      status,
      running: {
        version: APP_VERSION_INFO.version,
        releaseCode: APP_VERSION_INFO.releaseCode,
        releaseTitle: APP_VERSION_INFO.releaseTitle,
        commit: runningCommit,
        buildTime,
        nodeEnv: process.env.NODE_ENV || "production",
      },
      github: githubInfo,
      githubError,
      checkedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("GET /api/admin/version error:", error);
    return NextResponse.json({ error: "Error verificando versión del sistema." }, { status: 500 });
  }
}

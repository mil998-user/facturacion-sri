/**
 * Helper cliente para subir imágenes a Cloudinary (vía /api/upload) con fallback seguro a Base64.
 */
export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
    reader.readAsDataURL(file);
  });
}

export async function uploadImageMedia(
  file: File,
  folder: string,
  maxSizeMb = 4
): Promise<{ url: string; provider: string }> {
  if (file.size > maxSizeMb * 1024 * 1024) {
    throw new Error(`La imagen supera el límite de ${maxSizeMb} MB.`);
  }

  const dataUrl = await readFileAsDataUrl(file);
  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file: dataUrl, folder }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.url) {
        return { url: json.url, provider: json.provider || "cloudinary" };
      }
    }
  } catch (err) {
    console.warn("Fallo subida a /api/upload, usando fallback:", err);
  }

  return { url: dataUrl, provider: "inline-fallback" };
}

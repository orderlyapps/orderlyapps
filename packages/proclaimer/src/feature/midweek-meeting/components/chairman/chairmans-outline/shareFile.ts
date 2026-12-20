/**
 * Triggers a browser download of a blob. No-ops outside the browser
 * (tests, SSR) and returns without throwing.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Shares the blob as a file when the platform supports it, else falls back
 * to downloading it. Blob URLs cannot be handed to other apps, so sharing
 * is only attempted for real files.
 */
export async function shareFileBlob(blob: Blob, filename: string, title: string): Promise<void> {
  const file = new File([blob], filename, { type: blob.type });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  downloadBlob(blob, filename);
}

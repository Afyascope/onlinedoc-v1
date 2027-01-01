"use client";

import { useState, useRef, useId } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { getLocaleFromPathname } from "@/lib/locale-path.mjs";
import { IconUpload, IconX } from "@tabler/icons-react";

export interface UploadedFile {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
}

interface UploadIntentResponse {
  uploadId: string;
  uploadUrl: string;
  fileType: string;
}

interface CompletedUploadResponse {
  fileName: string;
  fileType: string;
  fileSize: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isUploadIntentResponse(value: unknown): value is UploadIntentResponse {
  return (
    isRecord(value) &&
    typeof value.uploadId === "string" &&
    typeof value.uploadUrl === "string" &&
    typeof value.fileType === "string"
  );
}

function isCompletedUploadResponse(value: unknown): value is CompletedUploadResponse {
  return (
    isRecord(value) &&
    typeof value.fileName === "string" &&
    typeof value.fileType === "string" &&
    typeof value.fileSize === "number"
  );
}

function responseError(value: unknown, fallback: string): string {
  return isRecord(value) && typeof value.error === "string" ? value.error : fallback;
}

interface FileUploaderProps {
  onFilesChange: (files: UploadedFile[]) => void;
  existing?: UploadedFile[];
  accept?: string;
  maxFiles?: number;
  className?: string;
}

export function FileUploader({ onFilesChange, existing = [], accept = ".jpg,.jpeg,.png,.gif,.webp,.pdf", maxFiles = 5, className }: FileUploaderProps) {
  const [files, setFiles] = useState<UploadedFile[]>(existing);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    if (!selected?.length) return;

    setUploading(true);
    setError("");
    const newFiles: UploadedFile[] = [];

    for (let i = 0; i < selected.length; i++) {
      if (files.length + newFiles.length >= maxFiles) break;

      let uploadId: string | undefined;
      try {
        const locale = getLocaleFromPathname(window.location.pathname) ?? "en";
        const intentResponse = await fetch(
          `/api/upload?locale=${encodeURIComponent(locale)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contentType: selected[i].type,
              fileSize: selected[i].size,
            }),
          },
        );
        const intent: unknown = await intentResponse.json().catch(() => null);
        if (!intentResponse.ok || !isUploadIntentResponse(intent)) {
          throw new Error(responseError(intent, "Upload could not be started"));
        }
        uploadId = intent.uploadId;

        const transferResponse = await fetch(intent.uploadUrl, {
          method: "PUT",
          mode: "cors",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          headers: { "Content-Type": intent.fileType },
          body: selected[i],
        });
        if (!transferResponse.ok) {
          throw new Error("Secure file transfer failed");
        }

        const completionResponse = await fetch(
          `/api/uploads/${encodeURIComponent(uploadId)}`,
          { method: "POST" },
        );
        const completed: unknown = await completionResponse.json().catch(() => null);
        if (!completionResponse.ok || !isCompletedUploadResponse(completed)) {
          throw new Error(responseError(completed, "Upload could not be verified"));
        }
        newFiles.push({
          id: uploadId,
          fileName: completed.fileName,
          fileType: completed.fileType,
          fileSize: completed.fileSize,
        });
      } catch (uploadError) {
        if (uploadId) {
          await fetch(`/api/uploads/${encodeURIComponent(uploadId)}`, {
            method: "DELETE",
          }).catch(() => undefined);
        }
        setError(uploadError instanceof Error ? uploadError.message : "Upload failed");
        break;
      }
    }

    const updated = [...files, ...newFiles];
    setFiles(updated);
    onFilesChange(updated);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeFile = async (file: UploadedFile) => {
    setError("");
    try {
      const response = await fetch(`/api/uploads/${encodeURIComponent(file.id)}`, {
        method: "DELETE",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "File removal failed");
      const updated = files.filter((candidate) => candidate.id !== file.id);
      setFiles(updated);
      onFilesChange(updated);
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "File removal failed");
    }
  };

  return (
    <div className={cn("space-y-3", className)}>
      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {files.map((f, index) => (
            <div key={f.id} className="relative group rounded-xl border border-border p-2 bg-white">
              {f.fileType.startsWith("image/") ? (
                <div className="relative h-20 w-full overflow-hidden rounded-lg">
                  <Image
                    src={`/api/consultation-files/${encodeURIComponent(f.id)}`}
                    alt={f.fileName}
                    width={240}
                    height={80}
                    sizes="(max-width: 640px) 50vw, 240px"
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full h-20 flex items-center justify-center rounded-lg bg-neutral-50 text-neutral-400 text-xs font-medium">
                  PDF
                </div>
              )}
              <button
                type="button"
                onClick={() => void removeFile(f)}
                aria-label={`Remove attachment ${index + 1}: ${f.fileName}`}
                className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                <IconX size={12} aria-hidden="true" />
              </button>
              <p className="text-[10px] text-neutral-500 truncate mt-1">{f.fileName}</p>
            </div>
          ))}
        </div>
      )}

      {files.length < maxFiles && (
        <label className={cn(
          "flex flex-col items-center justify-center border-2 border-dashed border-border rounded-xl p-6 cursor-pointer transition-colors",
          "hover:border-brand/50 hover:bg-brand/5",
          uploading && "opacity-50 pointer-events-none"
        )}>
          <IconUpload size={24} aria-hidden="true" className="mb-2 text-neutral-400" />
          <p className="text-sm text-neutral-500 font-secondary">
            {uploading ? "Uploading..." : "Drop files or click to upload"}
          </p>
          <p className="text-xs text-neutral-400 mt-1">JPG, PNG, GIF, WebP, PDF (max 10MB)</p>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            multiple
            onChange={handleUpload}
            disabled={uploading}
            aria-label="Supporting documents"
            aria-describedby={error ? `${inputId}-hint ${inputId}-error` : `${inputId}-hint`}
            aria-invalid={Boolean(error)}
            className="mt-3 w-full text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
          />
          <span id={`${inputId}-hint`} className="sr-only">
            JPG, PNG, GIF, WebP, or PDF files up to 10 megabytes each.
          </span>
        </label>
      )}
      {uploading && <p role="status" aria-live="polite" className="text-sm text-neutral-600">Uploading attachment…</p>}
      {error && <p id={`${inputId}-error`} role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

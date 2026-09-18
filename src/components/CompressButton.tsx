import { useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Loader2 } from "lucide-react";
import type { FileInfo, CompressionResult, ProgressPayload, CustomParams } from "../types";

interface CompressButtonProps {
  file: FileInfo;
  level: string;
  customParams?: CustomParams;
  onProgress: () => void;
  onComplete: (result: CompressionResult) => void;
  onError: (message: string) => void;
}

export default function CompressButton({ file, level, customParams, onProgress, onComplete, onError }: CompressButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleCompress = async () => {
    const ext = file.extension.toLowerCase();
    const outputPath = await save({
      defaultPath: `${file.name.replace(/\.[^.]+$/, "")}_comprimido.${ext}`,
      filters: [{ name: "Arquivo comprimido", extensions: [ext] }],
    });

    if (!outputPath) return;

    setIsLoading(true);
    onProgress();

    try {
      const unlisten = await listen<ProgressPayload>("compression-progress", (event) => {
        const { percent, message } = event.payload;
        window.dispatchEvent(
          new CustomEvent("progress-update", { detail: { percent, message } })
        );
      });

      const result: CompressionResult = await invoke("compress_file", {
        inputPath: file.path,
        outputPath,
        level,
        customParams: customParams ?? null,
      });

      unlisten();
      onComplete(result);
    } catch (err) {
      const message = typeof err === "string" ? err : "Erro desconhecido ao comprimir arquivo.";
      onError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      onClick={handleCompress}
      disabled={isLoading}
      className="w-full py-3 px-6 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold rounded-xl hover:from-violet-700 hover:to-indigo-700 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
    >
      {isLoading ? (
        <>
          <Loader2 className="w-5 h-5 animate-spin" />
          Processando...
        </>
      ) : (
        "Comprimir"
      )}
    </button>
  );
}

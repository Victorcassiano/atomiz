import { CheckCircle, RotateCcw, TrendingUp } from "lucide-react";
import type { CompressionResult } from "../types";

interface ResultCardProps {
  result: CompressionResult;
  onReset: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function ResultCard({ result, onReset }: ResultCardProps) {
  const isBigger = result.reduction_percent < 0;
  const absPercent = Math.abs(result.reduction_percent);

  return (
    <div className="text-center space-y-6 py-4">
      {isBigger ? (
        <TrendingUp className="w-16 h-16 mx-auto text-amber-500" />
      ) : (
        <CheckCircle className="w-16 h-16 mx-auto text-emerald-500" />
      )}
      <div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">
          {isBigger ? "Arquivo mantido!" : "Compressão concluída!"}
        </h2>
        <p className="text-gray-600">
          De <span className="font-semibold">{formatSize(result.original_size)}</span>{" "}
          para <span className={`font-semibold ${isBigger ? "text-amber-600" : "text-emerald-600"}`}>
            {formatSize(result.compressed_size)}
          </span>{" "}
          {isBigger ? (
            <span className="font-bold text-amber-600">
              ({absPercent.toFixed(0)}% maior — arquivo original preservado)
            </span>
          ) : (
            <span className="font-bold text-emerald-600">
              ({absPercent.toFixed(0)}% menor)
            </span>
          )}
        </p>
        {isBigger && (
          <p className="text-sm text-gray-400 mt-2">
            A compressão não reduziu o tamanho. O arquivo original foi mantido intacto.
          </p>
        )}
      </div>
      <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
        <p className="text-xs text-gray-400 mb-1">Salvo em:</p>
        <p className="text-sm text-gray-600 break-all">{result.output_path}</p>
      </div>
      <button
        onClick={onReset}
        className="inline-flex items-center gap-2 px-6 py-2 border-2 border-violet-600 text-violet-600 font-semibold rounded-xl hover:bg-violet-50 transition-colors"
      >
        <RotateCcw className="w-4 h-4" />
        Comprimir outro arquivo
      </button>
    </div>
  );
}

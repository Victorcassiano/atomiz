import { useState } from "react";
import { Zap, Scale, Rocket, Settings } from "lucide-react";
import type { CustomParams } from "../types";

interface CompressionSelectorProps {
  value: string;
  onChange: (value: string) => void;
  customParams: CustomParams;
  onCustomChange: (params: CustomParams) => void;
}

const levels = [
  {
    id: "fast",
    name: "Rápido",
    description: "Compressão mínima, processamento muito veloz",
    icon: Zap,
    color: "text-amber-500",
    border: "border-amber-400",
    bg: "bg-amber-50",
  },
  {
    id: "balanced",
    name: "Equilibrado",
    description: "Bom balanço entre tamanho e velocidade",
    icon: Scale,
    color: "text-violet-500",
    border: "border-violet-400",
    bg: "bg-violet-50",
  },
  {
    id: "maximum",
    name: "Máximo",
    description: "Compressão agressiva, menor arquivo possível",
    icon: Rocket,
    color: "text-emerald-500",
    border: "border-emerald-400",
    bg: "bg-emerald-50",
  },
  {
    id: "custom",
    name: "Personalizado",
    description: "Ajuste manual para avançados",
    icon: Settings,
    color: "text-orange-500",
    border: "border-orange-400",
    bg: "bg-orange-50",
  },
];

export default function CompressionSelector({
  value,
  onChange,
  customParams,
  onCustomChange,
}: CompressionSelectorProps) {
  const [showCustom, setShowCustom] = useState(false);

  const handleToggle = (id: string) => {
    onChange(id);
    setShowCustom(id === "custom");
  };

  return (
    <div>
      <p className="text-sm font-medium text-gray-600 mb-3">Nível de compressão</p>
      <div className="grid grid-cols-4 gap-3">
        {levels.map((level) => {
          const Icon = level.icon;
          const isSelected = value === level.id;
          return (
            <button
              key={level.id}
              onClick={() => handleToggle(level.id)}
              className={`
                p-4 rounded-xl border-2 text-center transition-all duration-200
                ${isSelected
                  ? `${level.border} ${level.bg} shadow-md`
                  : "border-gray-200 hover:border-gray-300"
                }
              `}
            >
              <Icon className={`w-6 h-6 mx-auto mb-2 ${level.color}`} />
              <p className="font-semibold text-gray-800 text-sm">{level.name}</p>
              <p className="text-xs text-gray-500 mt-1">{level.description}</p>
            </button>
          );
        })}
      </div>

      {showCustom && (
        <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-xl space-y-4">
          <div>
            <div className="flex justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Qualidade JPEG</label>
              <span className="text-sm font-bold text-orange-600">{customParams.quality}%</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={customParams.quality}
              onChange={(e) =>
                onCustomChange({ ...customParams, quality: Number(e.target.value) })
              }
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Mínima (1)</span>
              <span>Máxima (100)</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Dimensão máxima</label>
              <span className="text-sm font-bold text-orange-600">{customParams.max_dim}px</span>
            </div>
            <input
              type="range"
              min={512}
              max={4096}
              step={128}
              value={customParams.max_dim}
              onChange={(e) =>
                onCustomChange({ ...customParams, max_dim: Number(e.target.value) })
              }
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>512px</span>
              <span>4096px</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Nível deflate</label>
              <span className="text-sm font-bold text-orange-600">{customParams.deflate_level}</span>
            </div>
            <input
              type="range"
              min={1}
              max={9}
              value={customParams.deflate_level}
              onChange={(e) =>
                onCustomChange({ ...customParams, deflate_level: Number(e.target.value) })
              }
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>Rápido (1)</span>
              <span>Máximo (9)</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

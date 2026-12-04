import { Rocket, Scale, Settings, Zap } from 'lucide-react';
import type { CompressionLevel, CustomParams, FileCategory } from '../types';
import RangeSlider from './RangeSlider';

interface CompressionSelectorProps {
  value: CompressionLevel;
  onChange: (value: CompressionLevel) => void;
  customParams: CustomParams;
  onCustomChange: (params: CustomParams) => void;
  category?: FileCategory;
}

const levels = [
  {
    id: 'fast' as CompressionLevel,
    name: 'Rápido',
    description: 'Compressão mínima, processamento muito veloz',
    icon: Zap,
    color: 'text-amber-500',
    border: 'border-amber-400',
    bg: 'bg-amber-50',
  },
  {
    id: 'balanced' as CompressionLevel,
    name: 'Equilibrado',
    description: 'Bom balanço entre tamanho e velocidade',
    icon: Scale,
    color: 'text-violet-500',
    border: 'border-violet-400',
    bg: 'bg-violet-50',
  },
  {
    id: 'maximum' as CompressionLevel,
    name: 'Máximo',
    description: 'Compressão agressiva, menor arquivo possível',
    icon: Rocket,
    color: 'text-emerald-500',
    border: 'border-emerald-400',
    bg: 'bg-emerald-50',
  },
  {
    id: 'custom' as CompressionLevel,
    name: 'Personalizado',
    description: 'Ajuste manual para avançados',
    icon: Settings,
    color: 'text-orange-500',
    border: 'border-orange-400',
    bg: 'bg-orange-50',
  },
];

export default function CompressionSelector({
  value,
  onChange,
  customParams,
  onCustomChange,
  category,
}: CompressionSelectorProps) {
  const showCustom = value === 'custom';

  return (
    <div>
      <p className="text-sm font-medium text-gray-600 mb-3">Nível de compressão</p>
      <div
        role="radiogroup"
        aria-label="Nível de compressão"
        className="grid grid-cols-2 sm:grid-cols-4 gap-3"
        onKeyDown={(e) => {
          const ids = levels.map((l) => l.id);
          const idx = ids.indexOf(value);
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(ids[(idx + 1) % ids.length]);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(ids[(idx - 1 + ids.length) % ids.length]);
          }
        }}
      >
        {levels.map((level) => {
          const Icon = level.icon;
          const isSelected = value === level.id;
          return (
            <label
              key={level.id}
              className={`
                p-4 rounded-xl border-2 text-center transition-all duration-200 cursor-pointer
                ${
                  isSelected
                    ? `${level.border} ${level.bg} shadow-md`
                    : 'border-gray-200 hover:border-gray-300'
                }
              `}
            >
              <input
                type="radio"
                name="compression-level"
                value={level.id}
                checked={isSelected}
                onChange={() => onChange(level.id)}
                tabIndex={isSelected ? 0 : -1}
                aria-checked={isSelected}
                className="sr-only"
              />
              <Icon className={`w-6 h-6 mx-auto mb-2 ${level.color}`} aria-hidden="true" />
              <p className="font-semibold text-gray-800 text-sm">{level.name}</p>
              <p className="text-xs text-gray-500 mt-1">{level.description}</p>
            </label>
          );
        })}
      </div>

      {showCustom && (
        <div
          className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-xl space-y-4"
          aria-live="polite"
        >
          <RangeSlider
            id="quality-slider"
            label="Qualidade JPEG"
            value={customParams.quality}
            min={1}
            max={100}
            unit="%"
            minLabel="Mínima (1)"
            maxLabel="Máxima (100)"
            tooltip={
              'Controla a qualidade da compressão de imagens (JPEG/WebP). Valores mais altos ' +
              'preservam mais detalhes, mas geram arquivos maiores; valores menores reduzem o ' +
              'tamanho com perda de qualidade. Recomendado: 70–85.'
            }
            onChange={(v) => onCustomChange({ ...customParams, quality: v })}
          />
          <RangeSlider
            id="maxdim-slider"
            label="Dimensão máxima"
            value={customParams.max_dim}
            min={512}
            max={4096}
            step={128}
            unit="px"
            minLabel="512px"
            maxLabel="4096px"
            tooltip={
              'Define a largura ou altura máxima (em pixels) da imagem resultante. Imagens ' +
              'maiores que esse valor são redimensionadas, reduzindo o tamanho do arquivo. ' +
              'Recomendado: 1920px para uso na web.'
            }
            onChange={(v) => onCustomChange({ ...customParams, max_dim: v })}
          />
          <RangeSlider
            id="deflate-slider"
            label="Nível deflate"
            value={customParams.deflate_level}
            min={1}
            max={9}
            minLabel="Rápido (1)"
            maxLabel="Máximo (9)"
            tooltip={
              'Nível de compressão DEFLATE usado em arquivos PNG, PDF e texto. Níveis mais ' +
              'altos compactam mais, mas levam mais tempo para processar. Recomendado: 6 ' +
              '(bom equilíbrio entre tamanho e velocidade).'
            }
            onChange={(v) => onCustomChange({ ...customParams, deflate_level: v })}
          />
          {category === 'video' && (
            <RangeSlider
              id="video-maxdim-slider"
              label="Resolução máxima do vídeo"
              value={customParams.video_max_dim ?? 0}
              min={0}
              max={2160}
              step={120}
              unit="p"
              minLabel="Original"
              maxLabel="2160p"
              tooltip={
                'Define a resolução máxima do vídeo (em pixels de altura). 0 mantém a ' +
                'resolução original. Valores menores reduzem o tamanho do arquivo e o tempo ' +
                'de processamento. Recomendado: 1080p para uso na web.'
              }
              onChange={(v) =>
                onCustomChange({ ...customParams, video_max_dim: v === 0 ? undefined : v })
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

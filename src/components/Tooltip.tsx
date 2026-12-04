import type { ReactNode } from 'react';
import { useId } from 'react';

interface TooltipProps {
  /** Texto explicativo exibido ao passar o mouse ou focar o ícone */
  text: string;
  /** Elemento disparador, normalmente o ícone de informação "(i)" */
  children: ReactNode;
  /** Posição do balão em relação ao disparador */
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

const placements: Record<string, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

export default function Tooltip({ text, children, placement = 'top' }: TooltipProps) {
  const tooltipId = useId();

  return (
    <span className="group relative inline-flex items-center">
      {children}
      <span
        id={`atomiz-tooltip-${tooltipId}`}
        role="tooltip"
        className={`
          absolute z-50 px-2.5 py-1.5 text-xs font-medium text-white
          bg-gray-900 rounded-sm shadow-lg whitespace-nowrap text-center
          invisible opacity-0 transition-opacity duration-150 ease-out
          group-hover:visible group-hover:opacity-100
          group-focus-within:visible group-focus-within:opacity-100
          ${placements[placement]}
        `}
      >
        {text}
      </span>
    </span>
  );
}

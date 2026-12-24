import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface BarcodeSvgProps {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  fontSize?: number;
  className?: string;
}

export function BarcodeSvg({
  value,
  height = 44,
  width = 1.6,
  displayValue = true,
  fontSize = 12,
  className = '',
}: BarcodeSvgProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      const cleanVal = value.trim();
      const isEan13 = /^\d{13}$/.test(cleanVal);
      JsBarcode(svgRef.current, cleanVal, {
        format: isEan13 ? 'EAN13' : 'CODE128',
        lineColor: '#1A1817',
        background: 'transparent',
        width,
        height,
        displayValue,
        font: 'IBM Plex Mono, monospace',
        fontSize,
        margin: 4,
      });
    } catch {
      try {
        JsBarcode(svgRef.current, value.trim(), {
          format: 'CODE128',
          lineColor: '#1A1817',
          background: 'transparent',
          width,
          height,
          displayValue,
          font: 'IBM Plex Mono, monospace',
          fontSize,
          margin: 4,
        });
      } catch {
        // Leave blank if value cannot be encoded
      }
    }
  }, [value, height, width, displayValue, fontSize]);

  return (
    <svg
      ref={svgRef}
      aria-label={`باركود ${value}`}
      className={`max-w-full h-auto ${className}`}
    />
  );
}

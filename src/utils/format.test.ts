import { describe, expect, it } from 'vitest';
import { formatSize, formatTime } from './format';

describe('formatSize', () => {
  it('deve retornar bytes para valores abaixo de 1 KB', () => {
    expect(formatSize(0)).toBe('0 B');
    expect(formatSize(512)).toBe('512 B');
    expect(formatSize(1023)).toBe('1023 B');
  });

  it('deve converter para KB', () => {
    expect(formatSize(1024)).toBe('1.0 KB');
    expect(formatSize(1536)).toBe('1.5 KB');
  });

  it('deve converter para MB', () => {
    expect(formatSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatSize(1024 * 1024 * 2.5)).toBe('2.5 MB');
  });

  it('deve converter para GB', () => {
    expect(formatSize(1024 * 1024 * 1024)).toBe('1.00 GB');
  });
});

describe('formatTime', () => {
  it('deve formatar segundos em m:ss', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(5)).toBe('0:05');
    expect(formatTime(60)).toBe('1:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(3661)).toBe('61:01');
  });
});

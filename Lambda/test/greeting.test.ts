import { describe, expect, it } from 'vitest';
import { buildGreeting } from '../src/services/greeting.js';

describe('buildGreeting', () => {
  it('devuelve el saludo con el nombre dado', () => {
    expect(buildGreeting('Edgar')).toEqual({ message: 'Hola, Edgar' });
  });

  it('incluye el usuario tal cual (sin recortar ni transformar)', () => {
    expect(buildGreeting('Ana María')).toEqual({ message: 'Hola, Ana María' });
  });
});

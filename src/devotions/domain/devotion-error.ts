export type DevotionErrorCode = 'devotion_not_found' | 'not_devotion_author';

export class DevotionError extends Error {
  constructor(readonly code: DevotionErrorCode) {
    super(code);
  }
}

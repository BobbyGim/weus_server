export type BannerErrorCode = 'banner_not_found' | 'banner_invalid_period';

export class BannerError extends Error {
  constructor(readonly code: BannerErrorCode) {
    super(code);
  }
}

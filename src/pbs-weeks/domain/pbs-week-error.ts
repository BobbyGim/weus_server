export type PbsWeekErrorCode =
  | 'pbs_week_not_found'
  | 'pbs_period_overlap'
  | 'pbs_invalid_passage'
  | 'pbs_invalid_range';

export class PbsWeekError extends Error {
  constructor(readonly code: PbsWeekErrorCode) {
    super(code);
  }
}

export type AuditKind = 'VIEW' | 'CHANGE' | 'SIGN_IN' | 'SIGN_IN_FAILED' | 'SIGN_OUT' | 'DENIED';

export interface AuditEntry {
  id: string;
  kind: AuditKind;
  summary: string;
  staffName: string;
  patientId: string | null;
  patientName: string | null;
  details: unknown;
  ip: string;
  time: string;
}

export interface AuditPage {
  entries: AuditEntry[];
  /** Pass as `before` to get older entries. Null at the end. */
  next: string | null;
}

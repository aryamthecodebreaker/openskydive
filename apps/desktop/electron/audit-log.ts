import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DesktopAction, ProviderId, SafetyEvaluation, SessionMode } from '@openskydive/shared';

const LOG_DIR = path.join(os.homedir(), '.openskydive', 'logs');
const AUDIT_FILE = path.join(LOG_DIR, 'audit.jsonl');

export interface AuditRecord {
  timestamp: string;
  mode: SessionMode;
  provider: ProviderId;
  event: 'action_executed' | 'action_blocked' | 'action_rejected' | 'privacy_pause' | 'human_takeover' | 'double_esc';
  goal?: string;
  actionType?: DesktopAction['type'];
  label?: string;
  reason?: string;
  safetyLevel?: SafetyEvaluation['level'];
  latencyMs?: number;
}

export function appendAuditLog(record: Omit<AuditRecord, 'timestamp'>): void {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const line = JSON.stringify({
      timestamp: new Date().toISOString(),
      ...record,
    });
    fs.appendFileSync(AUDIT_FILE, `${line}\n`, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // audit logging must never crash desktop actions
  }
}

export function getAuditLogPath(): string {
  return AUDIT_FILE;
}

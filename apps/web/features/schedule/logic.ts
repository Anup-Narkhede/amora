import { addDays, parseDate, toIsoDate } from '@/lib/dates';
import type { Therapy } from '../ipd/types';
import type { PanchakarmaSession } from '../panchakarma/logic';
import type { Patient } from '../patients/types';

export interface ScheduleDay {
  dayNum: number;
  dateStr: string;
  dateFormatted: string;
  statusTag: 'PAST' | 'TODAY' | 'FUTURE';
}

export interface ScheduledTherapy {
  uniqueKey: string;
  patientId: string;
  patientName: string;
  patientGender: string;
  uhid: string;
  roomInfo: string;
  therapyName: string;
  notes?: string;
  dailyBreakdown: ScheduleDay[];
}

const MAX_DAYS = 90;

/** One entry per day from the start date. An unreadable start date counts as today. */
export function buildDays(startDate: string, totalDays: number, today: string): ScheduleDay[] {
  const start = parseDate(startDate);
  const first = start ? toIsoDate(start) : today;
  const count = Math.max(1, Math.min(MAX_DAYS, Math.floor(totalDays) || 1));
  return Array.from({ length: count }, (_, index) => {
    const dateStr = addDays(first, index);
    return {
      dayNum: index + 1,
      dateStr,
      dateFormatted: parseDate(dateStr)!.toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
        weekday: 'short',
      }),
      statusTag: dateStr === today ? 'TODAY' : dateStr < today ? 'PAST' : 'FUTURE',
    };
  });
}

/** A patient's unfinished Panchakarma protocols and inpatient therapies, day by day. */
export function buildSchedule(
  patient: Patient,
  protocols: PanchakarmaSession[],
  inpatientTherapies: Therapy[],
  today: string
): ScheduledTherapy[] {
  const shared = {
    patientId: patient.id,
    patientName: patient.fullName,
    patientGender: patient.gender,
    uhid: patient.uhid,
    roomInfo: patient.careStatus,
  };
  return [
    ...protocols
      .filter((protocol) => protocol.patientId === patient.id && protocol.status !== 'COMPLETED')
      .map((protocol) => ({
        ...shared,
        uniqueKey: protocol.id,
        therapyName: protocol.therapyName,
        notes: protocol.notes,
        dailyBreakdown: buildDays(protocol.startDate, protocol.totalDays, today),
      })),
    ...inpatientTherapies.map((therapy) => ({
      ...shared,
      uniqueKey: therapy.id,
      therapyName: therapy.procedure,
      dailyBreakdown: buildDays(therapy.date, 1, today),
    })),
  ];
}

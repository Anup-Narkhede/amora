export interface Vitals {
  id: string;
  date: string;
  bp: string;
  temp: string;
  pulse: string;
  spo2: string;
  nurse: string;
}

export interface Diet {
  id: string;
  date: string;
  meal: string;
  directives: string;
  status: string;
}

export interface Therapy {
  id: string;
  date: string;
  procedure: string;
  therapist: string;
  price: string;
  gstRate: number;
  sacCode: string;
  status: string;
  /** On an invoice already, so it must not be billed again. */
  isBilled: boolean;
}

export interface SoapNote {
  id: string;
  date: string;
  note: string;
  physician: string;
}

export interface CareRecord {
  vitals: Vitals[];
  diets: Diet[];
  therapies: Therapy[];
  soapNotes: SoapNote[];
}

export interface MealOrder extends Diet {
  patientId: string;
  patientName: string;
  roomInfo: string;
}

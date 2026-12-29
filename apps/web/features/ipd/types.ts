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
  status: string;
  /** Set once the therapy is on an invoice, so it isn't billed again. */
  invoiceNo?: string;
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
}

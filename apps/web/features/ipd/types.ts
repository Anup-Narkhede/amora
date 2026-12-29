export interface Readings {
  bp: string;
  temp: string;
  pulse: string;
  spo2: string;
  weight: string;
  /** Breaths a minute. */
  respRate: string;
}

export interface Vitals extends Readings {
  id: string;
  date: string;
  nurse: string;
}

export interface Diet {
  id: string;
  date: string;
  meal: string;
  /** The dish, or what was typed. */
  directives: string;
  /** The dish's tags and allergens when it was ordered. */
  details: string;
  note: string;
  /** The day it's for, as YYYY-MM-DD. */
  servedOn: string;
  /** Zero when it's included in the stay. */
  price: number;
  gstRate: number;
  sacCode: string;
  isBilled: boolean;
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

export interface MealOrderInput {
  patientIds: string[];
  mealTimeId: string;
  /** Empty when `directives` says what to prepare. */
  dishId: string;
  directives: string;
  /** For what was typed. A dish has its own. */
  price: number;
  note: string;
  date: string;
  /** Patients who may get a second order for this meal. */
  acceptedPatientIds: string[];
}

/** A patient who already has an order for the same meal and day. */
export interface DuplicateMeal {
  patientId: string;
  patientName: string;
  meal: string;
  directives: string;
}

export interface MealOrder extends Diet {
  patientId: string;
  patientName: string;
  roomInfo: string;
}

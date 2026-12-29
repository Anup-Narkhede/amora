/** Every storage key the app uses. Nothing else should spell one out. */
export const KEYS = {
  session: 'active_user_session',
  settings: 'hospital_settings',
  patients: 'patients_list',
  staff: 'staff_master',
  rooms: 'rooms_master',
  treatments: 'treatment_master',
  inventory: 'inventory_stock',
  appointments: 'appointments_list',
  prescriptions: 'prescriptions_list',
  panchakarma: 'panchakarma_sessions',
  invoices: 'billing_invoices',
  invoicesOld: 'invoices_list',
  consultations: (patientId: string) => `consultations_${patientId}`,
  dischargeSummary: (patientId: string) => `discharge_summary_${patientId}`,
  vitals: (patientId: string) => `ipd_vitals_${patientId}`,
  diets: (patientId: string) => `ipd_diet_${patientId}`,
  therapies: (patientId: string) => `ipd_therapy_${patientId}`,
  soapNotes: (patientId: string) => `ipd_soap_${patientId}`,
  pendingCharges: (patientId: string) => `pending_charges_${patientId}`,
} as const;

/** Names used before data was kept per hospital. They belong to the main hospital and are only read. */
export const LEGACY_KEYS = {
  session: 'amora_active_user_session',
  settings: 'amora_hospital_settings',
  patients: 'amora_patients_list',
  staff: 'amora_staff_master',
  rooms: ['amora_rooms_master', 'amora_room_master'],
  invoices: 'amora_invoices_list',
  forPatient: (key: string) => `amora_${key}`,
} as const;

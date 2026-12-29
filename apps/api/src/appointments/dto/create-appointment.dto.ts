export class CreateAppointmentDto {
  patientId: string;
  patientName: string;
  uhid: string;
  appointmentType: string;
  date: string;
  timeSlot: string;
  therapistOrDoctor: string;
  notes?: string;
}
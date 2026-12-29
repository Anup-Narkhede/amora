export interface Occupant {
  patientName: string;
  uhid: string;
  gender?: string;
}

export interface Room {
  id: string;
  roomNumber: string;
  roomType: string;
  category: string;
  dailyRate: number;
  status: 'AVAILABLE' | 'OCCUPIED';
  patientName: string;
  bedCapacity: number;
  occupiedBeds: number;
  occupants: Occupant[];
  currentOccupantGender: string;
}

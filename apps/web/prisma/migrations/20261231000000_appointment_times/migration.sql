-- CreateEnum
CREATE TYPE "AppointmentPlace" AS ENUM ('NONE', 'THERAPY_ROOM', 'PATIENT_ROOM');

-- CreateEnum
CREATE TYPE "GivenIn" AS ENUM ('NOT_SET', 'THERAPY_ROOM', 'PATIENT_ROOM', 'EITHER', 'NO_ROOM');

-- AlterTable
ALTER TABLE "Treatment" ADD COLUMN     "givenIn" "GivenIn" NOT NULL DEFAULT 'NOT_SET';

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "endTime" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "overlapAcceptedBy" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "place" "AppointmentPlace" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "placeName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "staffId" TEXT,
ADD COLUMN     "startTime" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "therapyRoomId" TEXT,
ADD COLUMN     "treatmentId" TEXT,
ALTER COLUMN "timeSlot" SET DEFAULT '';

-- CreateTable
CREATE TABLE "TherapyRoom" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TherapyRoom_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TherapyRoom_hospitalId_name_key" ON "TherapyRoom"("hospitalId", "name");

-- AddForeignKey
ALTER TABLE "TherapyRoom" ADD CONSTRAINT "TherapyRoom_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_treatmentId_fkey" FOREIGN KEY ("treatmentId") REFERENCES "Treatment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_therapyRoomId_fkey" FOREIGN KEY ("therapyRoomId") REFERENCES "TherapyRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Existing bookings: read times like "10:00 AM - 10:30 AM". Anything else keeps its text and is flagged in the app.
UPDATE "Appointment" SET
  "startTime" = to_char(to_timestamp(split_part("timeSlot", '-', 1), 'HH12:MI AM'), 'HH24:MI'),
  "endTime" = to_char(to_timestamp(split_part("timeSlot", '-', 2), 'HH12:MI AM'), 'HH24:MI')
WHERE "timeSlot" ~* '^\s*(0?[1-9]|1[0-2]):[0-5]\d\s*[AP]M\s*-\s*(0?[1-9]|1[0-2]):[0-5]\d\s*[AP]M\s*$';
UPDATE "Appointment" SET "startTime" = '', "endTime" = '' WHERE "startTime" >= "endTime";

-- Link a booking to a member of staff only when exactly one has that name.
UPDATE "Appointment" a SET "staffId" = s."id"
FROM (SELECT "hospitalId", trim("staffName") AS name, min("id") AS id FROM "Staff" GROUP BY 1, 2 HAVING count(*) = 1) s
WHERE s."hospitalId" = a."hospitalId" AND s.name = trim(a."therapistOrDoctor");

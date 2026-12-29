-- AlterTable
ALTER TABLE "Diet" ADD COLUMN     "patientDietId" TEXT;

-- CreateTable
CREATE TABLE "DietPlan" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "advice" TEXT NOT NULL DEFAULT '',
    "meals" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DietPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatientDiet" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "days" INTEGER NOT NULL,
    "advice" TEXT NOT NULL DEFAULT '',
    "meals" JSONB NOT NULL,
    "doctorName" TEXT NOT NULL,
    "isForKitchen" BOOLEAN NOT NULL,
    "stoppedOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PatientDiet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DietPlan_hospitalId_name_key" ON "DietPlan"("hospitalId", "name");

-- CreateIndex
CREATE INDEX "PatientDiet_patientId_createdAt_idx" ON "PatientDiet"("patientId", "createdAt");

-- CreateIndex
CREATE INDEX "Diet_patientDietId_idx" ON "Diet"("patientDietId");

-- AddForeignKey
ALTER TABLE "Diet" ADD CONSTRAINT "Diet_patientDietId_fkey" FOREIGN KEY ("patientDietId") REFERENCES "PatientDiet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientDiet" ADD CONSTRAINT "PatientDiet_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientDiet" ADD CONSTRAINT "PatientDiet_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;


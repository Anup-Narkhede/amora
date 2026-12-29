-- CreateEnum
CREATE TYPE "AuditKind" AS ENUM ('VIEW', 'CHANGE', 'SIGN_IN', 'SIGN_IN_FAILED', 'SIGN_OUT', 'DENIED');

-- AlterTable
ALTER TABLE "Hospital" ADD COLUMN "code" TEXT;
UPDATE "Hospital" SET "code" = upper(substr(md5(random()::text || "id"), 1, 8));
ALTER TABLE "Hospital" ALTER COLUMN "code" SET NOT NULL;

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "failedSignIns" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "mustChangePin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sessionVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Treatment" ADD COLUMN     "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "sacCode" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "InvoiceItem" ADD COLUMN     "gstRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN     "sacCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tax" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxable" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "AuditEntry" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "kind" "AuditKind" NOT NULL,
    "summary" TEXT NOT NULL,
    "staffId" TEXT,
    "staffName" TEXT NOT NULL,
    "patientId" TEXT,
    "patientName" TEXT,
    "recordId" TEXT,
    "details" JSONB,
    "ip" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Throttle" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Throttle_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "AuditEntry_hospitalId_createdAt_idx" ON "AuditEntry"("hospitalId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEntry_hospitalId_patientId_createdAt_idx" ON "AuditEntry"("hospitalId", "patientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Hospital_code_key" ON "Hospital"("code");

-- AddForeignKey
ALTER TABLE "AuditEntry" ADD CONSTRAINT "AuditEntry_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Bills made before GST was added: no tax, so the taxable value is the price.
UPDATE "InvoiceItem" SET "taxable" = "amount";

-- The audit log can only be added to. Deleting a whole hospital is the one exception.
CREATE FUNCTION protect_audit_entry() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "Hospital" WHERE "id" = OLD."hospitalId") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Audit entries cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER protect_audit_entry BEFORE UPDATE OR DELETE ON "AuditEntry"
FOR EACH ROW EXECUTE FUNCTION protect_audit_entry();

CREATE TRIGGER protect_audit_table BEFORE TRUNCATE ON "AuditEntry"
FOR EACH STATEMENT EXECUTE FUNCTION protect_audit_entry();

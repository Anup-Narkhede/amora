-- AlterTable
ALTER TABLE "Diet" ADD COLUMN     "details" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "dishId" TEXT,
ADD COLUMN     "mealTimeId" TEXT,
ADD COLUMN     "note" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "servedOn" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "MealTime" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "MealTime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Dish" (
    "id" TEXT NOT NULL,
    "hospitalId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mealTimeIds" TEXT[],
    "tags" TEXT NOT NULL DEFAULT '',
    "allergens" TEXT NOT NULL DEFAULT '',
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Dish_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MealTime_hospitalId_name_key" ON "MealTime"("hospitalId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Dish_hospitalId_name_key" ON "Dish"("hospitalId", "name");

-- CreateIndex
CREATE INDEX "Diet_hospitalId_servedOn_idx" ON "Diet"("hospitalId", "servedOn");

-- AddForeignKey
ALTER TABLE "Diet" ADD CONSTRAINT "Diet_mealTimeId_fkey" FOREIGN KEY ("mealTimeId") REFERENCES "MealTime"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diet" ADD CONSTRAINT "Diet_dishId_fkey" FOREIGN KEY ("dishId") REFERENCES "Dish"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealTime" ADD CONSTRAINT "MealTime_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Dish" ADD CONSTRAINT "Dish_hospitalId_fkey" FOREIGN KEY ("hospitalId") REFERENCES "Hospital"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing meals were for the day they were ordered, in Indian time.
UPDATE "Diet" SET "servedOn" = ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date;

-- Every hospital starts with the four meal times used until now.
INSERT INTO "MealTime" ("id", "hospitalId", "name", "position")
SELECT 'meal-' || h."id" || '-' || m.position, h."id", m.name, m.position
FROM "Hospital" h CROSS JOIN (VALUES
  ('Breakfast (Pratashahara)', 0), ('Lunch (Madhyahna Bhojana)', 1), ('Evening Soup (Yusha)', 2), ('Dinner (Ratri Bhojana)', 3)
) AS m(name, position);
UPDATE "Diet" d SET "mealTimeId" = m."id" FROM "MealTime" m WHERE m."hospitalId" = d."hospitalId" AND m."name" = d."meal";

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "contents" ADD COLUMN "lesson_id" UUID,
ADD COLUMN "position" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "uq_lessons_community_position" ON "lessons"("community_id", "position");

-- CreateIndex
CREATE INDEX "idx_lessons_community_position" ON "lessons"("community_id", "position");

-- CreateIndex
CREATE INDEX "idx_contents_lesson_position" ON "contents"("lesson_id", "position");

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contents" ADD CONSTRAINT "contents_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

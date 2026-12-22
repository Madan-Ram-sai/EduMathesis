-- AlterTable
ALTER TABLE "notes" ADD COLUMN "video_id" UUID;

-- CreateIndex
CREATE INDEX "idx_notes_video_id" ON "notes"("video_id");

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_video_id_fkey" FOREIGN KEY ("video_id") REFERENCES "videos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

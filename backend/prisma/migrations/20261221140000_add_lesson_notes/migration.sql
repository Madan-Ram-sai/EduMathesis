-- AlterEnum
ALTER TYPE "ContentType" ADD VALUE 'note';

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'new_note';

-- CreateTable
CREATE TABLE "notes" (
    "id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT DEFAULT '',
    "file_url" TEXT NOT NULL,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_id_fkey" FOREIGN KEY ("id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "ContentType" ADD VALUE 'assignment';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'new_post';
ALTER TYPE "NotificationType" ADD VALUE 'assignment_submitted';
ALTER TYPE "NotificationType" ADD VALUE 'assignment_graded';

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_community_id_fkey";

-- DropForeignKey
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_created_by_fkey";

-- DropIndex
DROP INDEX "idx_assignments_community_id";

-- DropIndex
DROP INDEX "idx_chat_messages_conversation_id";

-- DropIndex
DROP INDEX "idx_comments_content_id";

-- DropIndex
DROP INDEX "idx_notifications_user_id";

-- AlterTable
ALTER TABLE "assignment_submissions" ADD COLUMN     "graded_at" TIMESTAMPTZ,
ADD COLUMN     "graded_by" UUID;

-- AlterTable
ALTER TABLE "assignments" DROP COLUMN "community_id",
DROP COLUMN "created_at",
DROP COLUMN "created_by",
DROP COLUMN "deleted_at",
DROP COLUMN "updated_at";

-- AlterTable
ALTER TABLE "comments" ADD COLUMN     "deleted_by" UUID,
ADD COLUMN     "edited_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "unread_count" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "content_notification_mutes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "content_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "content_notification_mutes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_content_notif_mutes_content_id" ON "content_notification_mutes"("content_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_notification_mutes_user_id_content_id_key" ON "content_notification_mutes"("user_id", "content_id");

-- CreateIndex
CREATE INDEX "idx_assignment_submissions_student_id" ON "assignment_submissions"("student_id");

-- CreateIndex
CREATE INDEX "idx_chat_messages_conversation_created_id" ON "chat_messages"("conversation_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_comments_content_parent_created_id" ON "comments"("content_id", "parent_comment_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_comments_parent_id" ON "comments"("parent_comment_id");

-- CreateIndex
CREATE INDEX "idx_contents_community_created_id" ON "contents"("community_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "idx_email_verifications_user_id" ON "email_verifications"("user_id");

-- CreateIndex
CREATE INDEX "idx_notifications_user_unread" ON "notifications"("user_id", "is_read", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_notifications_user_ref_type" ON "notifications"("user_id", "ref_type", "ref_id", "type");

-- CreateIndex
CREATE INDEX "idx_password_resets_user_id" ON "password_resets"("user_id");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "idx_teacher_requests_status_created" ON "teacher_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "idx_teacher_requests_user_id" ON "teacher_requests"("user_id");

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_id_fkey" FOREIGN KEY ("id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_notification_mutes" ADD CONSTRAINT "content_notification_mutes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_notification_mutes" ADD CONSTRAINT "content_notification_mutes_content_id_fkey" FOREIGN KEY ("content_id") REFERENCES "contents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

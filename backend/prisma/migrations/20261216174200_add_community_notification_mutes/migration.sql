-- CreateTable
CREATE TABLE "community_notification_mutes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "community_notification_mutes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_community_notif_mutes_community_id" ON "community_notification_mutes"("community_id");

-- CreateIndex
CREATE UNIQUE INDEX "community_notification_mutes_user_id_community_id_key" ON "community_notification_mutes"("user_id", "community_id");

-- AddForeignKey
ALTER TABLE "community_notification_mutes" ADD CONSTRAINT "community_notification_mutes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_notification_mutes" ADD CONSTRAINT "community_notification_mutes_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

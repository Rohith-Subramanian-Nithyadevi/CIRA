CREATE TABLE IF NOT EXISTS "StudentAnnouncementState" (
  "id" TEXT NOT NULL,
  "announcementId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "seenAt" TIMESTAMP(3),
  "dismissedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "StudentAnnouncementState_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentAnnouncementState_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "Announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StudentAnnouncementState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "StudentAnnouncementState_announcementId_userId_key"
  ON "StudentAnnouncementState"("announcementId", "userId");
CREATE INDEX IF NOT EXISTS "StudentAnnouncementState_userId_dismissedAt_idx"
  ON "StudentAnnouncementState"("userId", "dismissedAt");
CREATE INDEX IF NOT EXISTS "StudentAnnouncementState_userId_seenAt_idx"
  ON "StudentAnnouncementState"("userId", "seenAt");

import { prisma } from "../db/index.js";
import {
  NOTIFICATION_CATEGORY_TYPES,
  NOTIFICATION_CONTENT_REF_TYPES,
  NOTIFICATION_DEFAULTS,
  NOTIFICATION_REF_TYPES,
} from "../constants.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid } from "../utils/validate.js";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
    return typeof value === "string" && UUID_REGEX.test(value);
}

/* Create (internal only; called by other services) */
// Groups by user + refType + refId + type. A repeat event bumps unreadCount
// (or resets it to 1 if the row was already read) and marks the row unread.
// Recipients who muted the target content item (video, post, or assignment) are skipped.
async function createNotificationService(notificationInput, db = prisma) {
  const isBatch = Array.isArray(notificationInput);
  const notifications = isBatch ? notificationInput : [notificationInput];
  if (notifications.length === 0) {
    throw new ApiError(400, "At least one notification is required");
  }
  if (
    notifications.some(
      (notification) =>
        !notification || typeof notification !== "object" || Array.isArray(notification),
    )
  ) {
    throw new ApiError(400, "Invalid notification data");
  }

  for (const { userId, type, refType, refId, communityId, message } of notifications) {
    if (!isValidUuid(userId)) {
      throw new ApiError(400, "Invalid userId");
    }
    if (!isValidUuid(refId)) {
      throw new ApiError(400, "Invalid refId");
    }
    if (communityId !== null && communityId !== undefined && !isValidUuid(communityId)) {
      throw new ApiError(400, "Invalid communityId");
    }
    if (!type || !refType || typeof message !== "string" || !message.trim()) {
      throw new ApiError(400, "Missing required fields");
    }
  }

  const userIds = [...new Set(notifications.map(({ userId }) => userId))];
  const users = await db.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true },
  });
  if (users.length !== userIds.length) {
    throw new ApiError(404, "Recipient not found");
  }

  const communityIds = [
    ...new Set(
      notifications
        .map(({ communityId }) => communityId)
        .filter((communityId) => communityId != null),
    ),
  ];
  if (communityIds.length) {
    const communities = await db.community.findMany({
      where: { id: { in: communityIds } },
      select: { id: true },
    });
    if (communities.length !== communityIds.length) {
      throw new ApiError(404, "Community not found");
    }
  }

  // Resolve target contentId (assignments, videos, and posts all share contents.id)
  const commentIds = [
    ...new Set(
      notifications
        .filter((n) => n.refType === NOTIFICATION_REF_TYPES.COMMENT)
        .map((n) => n.refId),
    ),
  ];
  const commentContentMap = new Map();
  if (commentIds.length) {
    const comments = await db.comment.findMany({
      where: { id: { in: commentIds } },
      select: { id: true, contentId: true },
    });
    for (const c of comments) {
      commentContentMap.set(c.id, c.contentId);
    }
  }

  const resolveMuteContentId = (notification) => {
    if (NOTIFICATION_CONTENT_REF_TYPES.includes(notification.refType)) {
      return notification.refId;
    }
    if (notification.refType === NOTIFICATION_REF_TYPES.COMMENT) {
      return commentContentMap.get(notification.refId) ?? null;
    }
    return null;
  };

  const resolveMuteCommunityId = (notification) => {
    if (notification.communityId) return notification.communityId;
    if (notification.refType === NOTIFICATION_REF_TYPES.COMMUNITY) return notification.refId;
    return null;
  };

  const targetCommunityIds = [
    ...new Set(notifications.map(resolveMuteCommunityId).filter(Boolean)),
  ];
  let mutedCommunityPairs = new Set();
  if (targetCommunityIds.length) {
    const communityMutes = await db.communityNotificationMute.findMany({
      where: { userId: { in: userIds }, communityId: { in: targetCommunityIds } },
      select: { userId: true, communityId: true },
    });
    mutedCommunityPairs = new Set(communityMutes.map((m) => `${m.userId}:${m.communityId}`));
  }

  const contentIds = [
    ...new Set(notifications.map(resolveMuteContentId).filter(Boolean)),
  ];
  let mutedPairs = new Set();
  if (contentIds.length) {
    const mutes = await db.contentNotificationMute.findMany({
      where: { userId: { in: userIds }, contentId: { in: contentIds } },
      select: { userId: true, contentId: true },
    });
    mutedPairs = new Set(mutes.map((m) => `${m.userId}:${m.contentId}`));
  }

  // Collapse duplicate keys within one batch so ON CONFLICT DO UPDATE does not hit the same row twice
  const byKey = new Map();
  for (const n of notifications) {
    const muteCommunityId = resolveMuteCommunityId(n);
    if (muteCommunityId && mutedCommunityPairs.has(`${n.userId}:${muteCommunityId}`)) {
      continue;
    }
    const muteContentId = resolveMuteContentId(n);
    if (muteContentId && mutedPairs.has(`${n.userId}:${muteContentId}`)) {
      continue;
    }

    const key = `${n.userId}|${n.refType}|${n.refId}|${n.type}`;
    const existing = byKey.get(key);
    byKey.set(key, {
      user_id: n.userId,
      type: n.type,
      ref_type: n.refType,
      ref_id: n.refId,
      community_id: n.communityId || null,
      message: n.message.trim(),
      event_count: (existing?.event_count ?? 0) + 1,
    });
  }

  const rows = [...byKey.values()];
  if (rows.length === 0) {
    return isBatch ? { count: 0 } : { muted: true, count: 0 };
  }

  const json = JSON.stringify(rows);
  const count = await db.$executeRaw`
    INSERT INTO notifications
      (id, user_id, type, ref_type, ref_id, community_id, message, unread_count, is_read, created_at, updated_at)
    SELECT gen_random_uuid(), x.user_id, x.type::"NotificationType", x.ref_type, x.ref_id,
           x.community_id, x.message, x.event_count, false, NOW(), NOW()
    FROM jsonb_to_recordset(${json}::jsonb)
      AS x(user_id uuid, type text, ref_type text, ref_id uuid, community_id uuid, message text, event_count int4)
    ON CONFLICT (user_id, ref_type, ref_id, type) DO UPDATE SET
      unread_count = CASE
        WHEN notifications.is_read THEN EXCLUDED.unread_count
        ELSE notifications.unread_count + EXCLUDED.unread_count
      END,
      is_read = false,
      message = EXCLUDED.message,
      community_id = EXCLUDED.community_id,
      updated_at = NOW()
  `;

  if (isBatch) {
    return { count };
  }

  const [single] = rows;
  return db.notification.findUnique({
    where: {
      userId_refType_refId_type: {
        userId: single.user_id,
        refType: single.ref_type,
        refId: single.ref_id,
        type: single.type,
      },
    },
    include: {
      community: {
        select: { id: true, name: true },
      },
    },
  });
}

// Notify every member of a community except one user (usually the author).
const notifyCommunityMembersService = async (communityId, exceptUserId, data, db = prisma) => {
  const members = await db.communityMember.findMany({
    where: { communityId, NOT: { userId: exceptUserId } },
    select: { userId: true },
  });
  if (!members.length) return { count: 0 };
  return createNotificationService(members.map(({ userId }) => ({ ...data, userId, communityId })), db);
};

// this is for getting notifications for a user. It will return the notifications in descending order of creation date. 
// It will also return the total count of notifications for the user. It will also return the notifications in paginated form. 
// The limit and offset can be passed as query parameters. The default limit is 20 and the maximum limit is 100.
const getNotificationsService = async (
    userId,
    communityId,
    unreadOnly = false,
    limit = NOTIFICATION_DEFAULTS.LIMIT,
    offset = 0,
    category = null,
) => {
  if (!isValidUuid(userId)) {
      throw new ApiError(400, "Invalid userId");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > NOTIFICATION_DEFAULTS.MAX_LIMIT) {
      throw new ApiError(400, `Limit must be between 1 and ${NOTIFICATION_DEFAULTS.MAX_LIMIT}`);
  }
  if (!Number.isInteger(offset) || offset < 0) {
      throw new ApiError(400, "Offset must be a positive integer");
  }

  if (communityId && !isValidUuid(communityId)) {
      throw new ApiError(400, "Invalid CommunityId")
  }
  if (category && !Object.hasOwn(NOTIFICATION_CATEGORY_TYPES, category)) {
      throw new ApiError(400, "Invalid notification category");
  }

  const baseWhere = {
      userId,
      ...(communityId ? { communityId } : {}),
  };

  const categoryTypes = category ? NOTIFICATION_CATEGORY_TYPES[category] : null;
  const categoryWhere = categoryTypes
      ? { ...baseWhere, type: { in: categoryTypes } }
      : baseWhere;

  const whereClause = {
      ...categoryWhere,
      ...(unreadOnly ? { isRead: false } : {}),
  };

  const hasCategoryRows = !categoryTypes || categoryTypes.length > 0;
  const [notifications, totalCount, unreadCount, unreadByType, unreadByCommunity] =
      await Promise.all([
          hasCategoryRows
              ? prisma.notification.findMany({
                  where: whereClause,
                  orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                  take: limit,
                  skip: offset,
              })
              : Promise.resolve([]),
          hasCategoryRows ? prisma.notification.count({ where: categoryWhere }) : Promise.resolve(0),
          prisma.notification.count({ where: { ...baseWhere, isRead: false } }),
          prisma.notification.groupBy({
              by: ["type"],
              where: { ...baseWhere, isRead: false },
              _count: { _all: true },
          }),
          prisma.notification.groupBy({
              by: ["communityId"],
              where: {
                  userId,
                  isRead: false,
                  communityId: { not: null },
                  community: { deletedAt: null },
              },
              _count: { _all: true },
          }),
      ]);

  const unreadCountByType = new Map(
      unreadByType.map((entry) => [entry.type, entry._count._all]),
  );
  const sumCategoryUnread = (types) =>
      types.reduce((total, type) => total + (unreadCountByType.get(type) ?? 0), 0);
  const communityUnreadCounts = Object.fromEntries(
      unreadByCommunity
          .filter((entry) => entry.communityId)
          .map((entry) => [entry.communityId, entry._count._all]),
  );

  return {
      notifications,
      unreadCount,
      totalCount,
      categoryUnreadCounts: {
          requests: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.requests),
          chats: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.chats),
          community: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.community),
      },
      communityUnreadCounts,
  };
};

// Counts unread groups (rows), not individual events.
const getUnreadCountService = async (userId) => {
  assertUuid(userId, "userId");
  const unreadCount = await prisma.notification.count({
    where: { userId, isRead: false },
  });
  return { unreadCount };
};

/* Read / delete */
const markNotificationReadService = async (notificationId, userId) => {
  if (!isValidUuid(notificationId)) {
      throw new ApiError(400, "Invalid notificationId");
  }

  if (!isValidUuid(userId)) {
      throw new ApiError(400, "Invalid UserId");
  }

  const result = await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, unreadCount: 0 },
  });
  if (result.count === 0) {
      throw new ApiError(404, "Notification not found");
  }
}

async function markAllNotificationsReadService(userId, communityId = null, category = null) {
  if (!isValidUuid(userId)) {
      throw new ApiError(400, "Invalid userId");
  }
  if (communityId !== null && communityId !== undefined && !isValidUuid(communityId)) {
      throw new ApiError(400, "Invalid communityId");
  }
  if (category && !Object.hasOwn(NOTIFICATION_CATEGORY_TYPES, category)) {
      throw new ApiError(400, "Invalid notification category");
  }

  const categoryTypes = category ? NOTIFICATION_CATEGORY_TYPES[category] : null;
  if (categoryTypes && categoryTypes.length === 0) {
    return { updatedCount: 0 };
  }

  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
      ...(communityId ? { communityId } : {}),
      ...(categoryTypes ? { type: { in: categoryTypes } } : {}),
    },
    data: { isRead: true, unreadCount: 0 },
  });

  return { updatedCount: result.count };
}

async function removeNotificationService(notificationId, userId) {
  if (!isValidUuid(notificationId)) {
    throw new ApiError(400, "Invalid notificationId");
  }
  if (!isValidUuid(userId)) {
    throw new ApiError(400, "Invalid userId");
  }

  const result = await prisma.notification.deleteMany({
    where: { id: notificationId, userId },
  });
  if (result.count === 0) {
    throw new ApiError(404, "Notification not found");
  }

  return { deletedCount: result.count };
}

/* Per-content mute / unmute (video, post, assignment) */
// Same access rule as the rest of the app: admin, or a member of the content's community.
const muteContentService = async (user, contentId) => {
  assertUuid(contentId, "contentId");
  const content = await prisma.content.findFirst({
    where: { id: contentId, deletedAt: null, community: { deletedAt: null } },
    select: { id: true, communityId: true },
  });
  if (!content) {
    throw new ApiError(404, "Content not found");
  }

  if (user.role !== "admin") {
    const member = await prisma.communityMember.findFirst({
      where: { userId: user.id, communityId: content.communityId },
      select: { id: true },
    });
    if (!member) {
      throw new ApiError(403, "You are not a member of this community");
    }
  }

  await prisma.contentNotificationMute.upsert({
    where: { userId_contentId: { userId: user.id, contentId } },
    create: { userId: user.id, contentId },
    update: {},
  });

  return { contentId, muted: true };
};

// No membership check: it only removes the caller's own mute record.
const unmuteContentService = async (userId, contentId) => {
  assertUuid(contentId, "contentId");
  await prisma.contentNotificationMute.deleteMany({
    where: { userId, contentId },
  });
  return { contentId, muted: false };
};

const listMutedContentService = async (userId, communityId = null) => {
  if (communityId) {
    assertUuid(communityId, "communityId");
  }
  const rows = await prisma.contentNotificationMute.findMany({
    where: {
      userId,
      content: {
        deletedAt: null,
        community: { deletedAt: null },
        ...(communityId ? { communityId } : {}),
      },
    },
    select: { contentId: true },
    orderBy: { createdAt: "desc" },
  });
  return { contentIds: rows.map((row) => row.contentId) };
};

/* ---------- Per-community mute / unmute ---------- */
const muteCommunityService = async (user, communityId) => {
  assertUuid(communityId, "communityId");
  const community = await prisma.community.findFirst({
    where: { id: communityId, deletedAt: null },
    select: { id: true },
  });
  if (!community) {
    throw new ApiError(404, "Community not found");
  }

  if (user.role !== "admin") {
    const member = await prisma.communityMember.findFirst({
      where: { userId: user.id, communityId },
      select: { id: true },
    });
    if (!member) {
      throw new ApiError(403, "You are not a member of this community");
    }
  }

  await prisma.communityNotificationMute.upsert({
    where: { userId_communityId: { userId: user.id, communityId } },
    create: { userId: user.id, communityId },
    update: {},
  });

  return { communityId, muted: true };
};

const unmuteCommunityService = async (userId, communityId) => {
  assertUuid(communityId, "communityId");
  await prisma.communityNotificationMute.deleteMany({
    where: { userId, communityId },
  });
  return { communityId, muted: false };
};

const listMutedCommunitiesService = async (userId) => {
  const rows = await prisma.communityNotificationMute.findMany({
    where: {
      userId,
      community: { deletedAt: null },
    },
    select: { communityId: true },
    orderBy: { createdAt: "desc" },
  });
  return { communityIds: rows.map((row) => row.communityId) };
};

export {
  createNotificationService,
  notifyCommunityMembersService,
  getNotificationsService,
  getUnreadCountService,
  markNotificationReadService,
  markAllNotificationsReadService,
  removeNotificationService,
  muteContentService,
  unmuteContentService,
  listMutedContentService,
  muteCommunityService,
  unmuteCommunityService,
  listMutedCommunitiesService,
};
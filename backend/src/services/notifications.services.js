import { prisma } from "../db/index.js";
import { NOTIFICATION_CATEGORY_TYPES, NOTIFICATION_DEFAULTS } from "../constants.js";
import { ApiError } from "../utils/ApiError.js";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
    return typeof value === "string" && UUID_REGEX.test(value);
}

//this creates notification records for events such as new videos or teacher approvals.
// notification is created in the notification table and sent to the user via push notification.
// notification is also sent to the community if the notification is related to a community.
// notification is also sent to the user via email if the user has enabled email notifications.
async function createNotificationService(notificationInput, db = prisma) {
    const isBatch = Array.isArray(notificationInput);
    const notifications = isBatch ? notificationInput : [notificationInput];
    if (notifications.length === 0) {
        throw new ApiError(400, "At least one notification is required");
    }
    if (notifications.some((notification) => !notification || typeof notification !== "object" || Array.isArray(notification))) {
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

    const data = notifications.map(({ userId, type, refType, refId, communityId, message }) => ({
        userId,
        type,
        refType,
        refId,
        communityId: communityId || null,
        message: message.trim(),
    }));

    if (isBatch) {
        return db.notification.createMany({ data });
    }

    return db.notification.create({
        data: data[0],
        include: {
            community: {
                select: { id: true, name: true },
            },
        },
    });
}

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
    const [notifications, totalCount, unreadCount, unreadByType] =
        await Promise.all([
            hasCategoryRows
                ? prisma.notification.findMany({
                    where: whereClause,
                    orderBy: { createdAt: "desc" },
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
        ]);

    // console.log({ category, totalCount, unreadCount, unreadByType, notifications });
    const unreadCountByType = new Map(
        unreadByType.map((entry) => [entry.type, entry._count._all]),
    );
    const sumCategoryUnread = (types) =>
        types.reduce((total, type) => total + (unreadCountByType.get(type) ?? 0), 0);

    return {
        notifications,
        unreadCount,
        totalCount,
        categoryUnreadCounts: {
            requests: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.requests),
            chats: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.chats),
            community: sumCategoryUnread(NOTIFICATION_CATEGORY_TYPES.community),
        },
    };
};

const markNotificationReadService = async (notificationId, userId) => {
    if (!isValidUuid(notificationId)) {
        throw new ApiError(400, "Invalid notificationId");
    }

    if (!isValidUuid(userId)) {
        throw new ApiError(400, "Invalid UserId");
    }

    const result = await prisma.notification.updateMany({
        where: { id: notificationId, userId },
        data: { isRead: true },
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
        data: { isRead: true },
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

export {
    createNotificationService,
    getNotificationsService,
    markNotificationReadService,
    markAllNotificationsReadService,
    removeNotificationService,
};
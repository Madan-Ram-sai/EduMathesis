import { prisma } from "../db/index.js";
import { NOTIFICATION_DEFAULTS } from "../constants.js";
import { ApiError } from "../utils/ApiError.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
  return typeof value === "string" && UUID_REGEX.test(value);
}

//this is for sending notification to a user when a new assignment is posted, a new video is uploaded, a doubt is replied, a chat request is sent, or a teacher is approved. 
// notification is created in the notification table and sent to the user via push notification.
// notification is also sent to the community if the notification is related to a community.
// notification is also sent to the user via email if the user has enabled email notifications.
async function sendNotificationService({userId,type,refType,refId,communityId = null,message}) {
    if (!isValidUuid(userId)) {
        throw new ApiError(400, "Invalid userId");
    }
    if(!isValidUuid(refId)){
        throw new ApiError(400, "Invalid refId");
    }
    if(communityId !==null && communityId !== undefined && !isValidUuid(communityId)) {
        throw new ApiError(400, "Invalid communityId");
    }
    if (!type || !refType || !message?.trim()) {
        throw new ApiError(400, "Missing required fields");
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
        throw new ApiError(404, "Recipient not found");
    }

    if (communityId) {
        const community = await prisma.community.findUnique({
        where: { id: communityId },
        select: { id: true },
        });
        if (!community) {
        throw new ApiError(404, "Community not found");
        }
    }
    
    const notification = await prisma.notification.create({
        data: {
            userId,
            type,
            refType,
            refId,
            communityId: communityId || null,
            message: message.trim(),
        },
        include: {
        community: {
            select: { id: true, name: true },
        },
        },
    });

    return notification;
}

// this is for getting notifications for a user. It will return the notifications in descending order of creation date. 
// It will also return the total count of notifications for the user. It will also return the notifications in paginated form. 
// The limit and offset can be passed as query parameters. The default limit is 20 and the maximum limit is 100.
const getNotificationsService = async (userId, communityId, unreadOnly=false,limit = NOTIFICATION_DEFAULTS.LIMIT, offset = 0) => {
    if (!isValidUuid(userId)) {
        throw new ApiError(400, "Invalid userId");
    }
    if(limit < 1 || limit > NOTIFICATION_DEFAULTS.MAX_LIMIT) {
        throw new ApiError(400, `Limit must be between 1 and ${NOTIFICATION_DEFAULTS.MAX_LIMIT}`);
    }
    if(offset < 0) {
        throw new ApiError(400, "Offset must be a positive integer");
    }

    if(communityId&& !isValidUuid(communityId)){
        throw new ApiError(400,"Invalid CommunityId")
    }

    const whereClause = {
        userId,
        ...(communityId ?  { communityId }: {}),
        ...(unreadOnly && { isRead: false }),
    };

    const [notifications, totalCount, unreadCount] = await Promise.all([
        prisma.notification.findMany({
            where: whereClause,
            orderBy: { createdAt: "desc" },
            take: limit,
            skip: offset,
        }),
        prisma.notification.count({ where: { userId, ...(communityId ? { communityId } : {}) } }),
        prisma.notification.count({ where: { userId, ...(communityId ? { communityId } : {}), isRead: false } }),
    ]);

  return {
    notifications,
    unreadCount,
    totalCount,
  };
};

const markNotificationReadService= async (notificationId ,userId) => {
    if(!isValidUuid(notificationId)){
        throw new ApiError(400,"Invalid notificationId");
    }
    
    if(!isValidUuid(userId)){
        throw new ApiError(400,"Invalid UserId");
    }

    const result = await prisma.notification.updateMany({
        where: { id: notificationId, userId },
        data: { isRead: true },
    });
    if (result.count === 0) {
        throw new ApiError(404, "Notification not found");
    }

}

async function markAllNotificationsReadService(userId, communityId = null) {
  if (!isValidUuid(userId)) {
    throw new ApiError(400, "Invalid userId");
  }
  if (communityId !== null && communityId !== undefined && !isValidUuid(communityId)) {
    throw new ApiError(400, "Invalid communityId");
  }

  const result = await prisma.notification.updateMany({
    where: {
      userId,
      isRead: false,
      ...(communityId ? { communityId } : {}),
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
  sendNotificationService,
  getNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
  removeNotificationService,
};
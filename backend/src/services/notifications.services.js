import {asyncHandler} from "../utils/asyncHandler.js";
import { ApiError,ApiError } from "../utils/ApiError.js";
import { prisma } from "../db/index.js";
import {Notification_DEFAULTS, Notification_REF_TYPES} from "../constants.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value);
}
async function sendNotification({userId,type,  refType,  refId,  communityId = null,  message}) {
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
        isRead: false,
        },
        include: {
        community: {
            select: { id: true, name: true },
        },
        },
    });

    return notification;
}
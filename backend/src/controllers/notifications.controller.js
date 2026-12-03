import {asyncHandler} from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiError.js";
import {
    sendNotificationService,
    getNotificationsService,
    markNotificationReadService
} from "../services/notifications.services.js"
import { ApiResponse } from "../utils/ApiResponse.js";

const sendNotification = asyncHandler(async (req,res)=>{
    const {userId,type,refType,refId,communityId,message}=req.body;

    const notification = await sendNotificationService(userId,type,refType,refId,communityId,message);
    
    return res.status(201).json(
        new ApiResponse(201,notification,"notification sent successfully")
    )
});

const listOfNotifcations = asyncHandler(async (req,res)=>{
    const {userId,communityId,unreadOnly,limit,offset}=req.query;

    const notifications = await getNotificationsService(userId,communityId,unreadOnly,limit,offset);

    return res.status(200).json(
        new ApiResponse(200,notifications,"notifications retrieved successfully")
    )
});

const markNotificationRead = asyncHandler(async (req,res)=>{
    const {notificationId,userId} = req.params;

    await markNotificationReadService(notificationId,userId);

    return res.status(200).json(
        new ApiResponse(200,null,"notification marked as read successfully")
    )
});

export {sendNotification,listOfNotifcations,markNotificationRead};
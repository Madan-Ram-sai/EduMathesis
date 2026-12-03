import {asyncHandler} from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiError.js";
import {sendNotificationService} from "../services/notifications.services.js"
import { ApiResponse } from "../utils/ApiResponse.js";

const sendNotification = asyncHandler(async (req,res)=>{
    const {userId,type,refType,refId,communityId,message}=req.body;

    const notification = await sendNotificationService(userId,type,refType,refId,communityId,message);
    
    return res.status(201).json(
        new ApiResponse(201,notification,"notification sent successfully")
    )
});



export {sendNotification};
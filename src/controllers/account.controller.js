import AdminSession from "../models/admin-session.model.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/env.js";

export const getAdminProfile = async(req, res, next) => {
    try {
        const admin = req.admin;

        const data = {
            id: admin._id,
            email: admin.email,
            status: admin.status
        }

        return ApiResponse(res, HTTP_STATUS.OK, "Admin profile fetched successfully", data);
    } catch (error) {
        next(error);
    }
}

export const adminLogut = async(req, res, next) => {
    try {
        await AdminSession.deleteOne({_id: req.adminSession._id, adminId: req.admin._id });

        // Clear acess token cookie
        res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
        
        return ApiResponse(res, HTTP_STATUS.OK, "Admin logout successfuly");
    } catch (error) {
        console.log("Error while admin logout:",error);
        next(error);
    }
}
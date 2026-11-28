import Admin from "../models/admin.model.js";
import AdminSession from "../models/admin-session.model.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AdminStatus } from "../utils/enum.js";

import { verifyAccessToken, hashToken } from "../utils/helper.js";
import { SESSION_COOKIE_NAME } from "../config/env.js";

const authenticate = async (req, res, next) => {
    try {
        // const authHeader = req.headers.authorization;

        // Get JWT directly from HTTP-only cookie
        const token = req.cookies?.[SESSION_COOKIE_NAME];

        if(!token) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Authorization token is required")
        }

        // Removing bearer keyword
        // const token = authHeader.replace("Bearer", '').trim()
        // const token = token.split(/\s+/)[1];


        //Verify jwt token
        let decoded;

        try {
            decoded = verifyAccessToken(token);
        } catch (error) {
            // Token expired
            if (error.name === "TokenExpiredError") {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Access token has expired");
            }

            // Invalid token
            if (error.name === "JsonWebTokenError") {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid access token");
            }

            // Token not active yet
            if (error.name === "NotBeforeError") {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED,"Access token is not active");
            }

            throw error;

        }

        // Validate JWT payload
        if (typeof decoded !== "object" || typeof decoded.userId !== "string" || 
            typeof decoded.jti !== "string" || !/^[a-f0-9]{64}$/.test(decoded.jti)) {
                throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid access token")
        }

         // Verify active session
        const session = await AdminSession.findOne({
            adminId: decoded.userId,
            tokenHash: hashToken(decoded.jti),
            expiresAt: { $gt: new Date() },
        });

        if (!session) {
            throw new ApiError(
                HTTP_STATUS.UNAUTHORIZED,
                "Session expired or logged out"
            );
        }

        // Retrieve current active admin
        const admin = await Admin.findOne({_id: decoded.userId, status: AdminStatus.ACTIVE}).select(("_id email status"))

        if (!admin) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Admin account is unavailable");
        }

        req.admin = admin;
        req.adminSession = session;

        next();
    } catch (error) {
        console.log("Error in authenticate:",error)
        next(error);
    }
}

export default authenticate;
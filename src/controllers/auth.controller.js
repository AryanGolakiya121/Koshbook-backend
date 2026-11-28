import jwt from "jsonwebtoken";
import argon2 from "argon2";
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import env, { SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS } from "../config/env.js";
import Admin from "../models/admin.model.js";
import AdminSession from "../models/admin-session.model.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AdminStatus } from "../utils/enum.js";
import { comparePassword, generateAccessToken, generateToken, hashToken } from "../utils/helper.js";


export const loginAdmin = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const admin = await Admin.findOne({ email: email.trim().toLowerCase() }).select("-__v")

        if (!admin) {
            throw new ApiError(HTTP_STATUS.NOT_FOUND, "Admin not found with this email")
        }
        
        if (admin.status !== AdminStatus.ACTIVE) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Admin account is not active");
        }

        const isPasswordValid = await comparePassword(password, admin?.password);

        if (!isPasswordValid) {
            throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Password is not valid")
        }

        // Generate a unique session identifier
        const sessionId = generateToken();

        const tokenPayload = {
            userId: admin._id.toString(),
            jti: sessionId,
        }

        const accessToken = generateAccessToken(tokenPayload);

        // Extract expiration from signed JWT
        const decoded = jwt.decode(accessToken);

        if (!decoded || typeof decoded !== "object" || typeof decoded.exp !== "number" ) {
            throw new Error("Invalid access token expiration");
        }

        // Store only its hash
        const tokenHash = hashToken(sessionId);

        // Calculate session expiration
        const expiresAt = new Date(decoded.exp * 1000);

        // Create MongoDB session
        await AdminSession.create({
            adminId: admin._id,
            tokenHash,
            expiresAt
        });



        // const refreshToken = generateRefreshToken(tokenPayload);
        // const refreshTokenHash = hashToken(refreshToken);
        // const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        admin.lastLoginAt = new Date();
        await admin.save();

        res.cookie(SESSION_COOKIE_NAME, accessToken, {
            ...SESSION_COOKIE_OPTIONS,
            expiresAt: expiresAt
        })
        const data = {
            admin: {
                id: admin._id,
                email: admin.email,
                status: admin.status,
            },
            accessToken
        }
        // res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions)
        return ApiResponse(res, HTTP_STATUS.OK, "Login Successfull", data)
    } catch (error) {
        console.log("Error while admin login:", error);
        next(error);
    }
}


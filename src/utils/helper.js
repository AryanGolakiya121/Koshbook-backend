import jwt from "jsonwebtoken";
import env from "../config/env.js";
import crypto from "node:crypto";
import argon2 from "argon2";

export const encrypt = async (passoword) => {
    return await argon2.hash(passoword, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
    })
}


export const comparePassword = async(plainPassword, hashedPassword) => {
   return await argon2.verify(hashedPassword, plainPassword)
}

export const generateAccessToken = (payload) => {
    return jwt.sign(
        payload,
        env.jwt.accessSecret,
        {
            algorithm: "HS256",
            expiresIn: env.jwt.accessExpiresIn,
        }
    )
}

// export const generateRefreshToken = (payload) => {
//     return jwt.sign(
//         payload,
//         env.jwt.refreshSecret,
//         {
//             expiresIn: env.jwt.refreshExpiresIn
//         }
//     )
// }

export const verifyAccessToken = (token) => {
    return jwt.verify(token, env.jwt.accessSecret, {
        algorithms: ["HS256"]
    })
}

// export const verifyRefreshToken = (token) => {
//     return jwt.verify(token, env.jwt.refreshSecret)
// }

export const hashToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex")
}

export const generateToken = () => {
    return crypto.randomBytes(32).toString("hex")
}
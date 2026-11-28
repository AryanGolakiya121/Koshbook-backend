import argon2 from "argon2";
import { z } from "zod";

import env from "../config/env.js";
import logger from "../config/logger.js";

import { connectDatabase, disconnectDatabase } from "../config/database.js";
import Admin from "../models/admin.model.js";

// const bootstrapSchema = z.object({
//     email: z.email().transform((value) => value.toLowerCase()),
//     password: z.string().min(12).max(128),
// });

const createAdmin = async () => {
    try {

        // const credentials = bootstrapSchema.parse({
        //     email: process.env.ADMIN_BOOTSTRAP_EMAIL,
        //     password: process.env.ADMIN_BOOTSTRAP_PASSWORD,
        // });

        await connectDatabase(env.mongoUri);

        const adminEmail = "gandgstyle@gmail.com";
        const adminPassword = "GandG@5947";

        const existingAdmin = await Admin.exists({})

        if (existingAdmin) {
            logger.warn("Admin account already exists. Creation blocked.");
            return;
        }

        const passwordHash = await argon2.hash(adminPassword,{
                type: argon2.argon2id,
                memoryCost: 19456,
                timeCost: 2,
                parallelism: 1,
            }
        );

        await Admin.create({
            email: adminEmail,
            password: passwordHash,
        });

        logger.info("Admin account created successfully.");

    } catch (error) {
        logger.error(
            { errorName: error.name },
            "Admin provisioning failed"
        );
        process.exitCode = 1;
    } finally {
        await disconnectDatabase();
        process.exitCode = 1;
    }
}

await createAdmin();
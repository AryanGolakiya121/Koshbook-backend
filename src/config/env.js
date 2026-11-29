import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(4100),

  MONGO_URI: z
    .string()
    .min(1, "MongoDB connection URI is required")
    .refine(
      (value) =>
        value.startsWith("mongodb://") ||
        value.startsWith("mongodb+srv://"),
      "Invalid MongoDB connection URI"
    ),

  CLIENT_URL: z
    .url("Invalid frontend URL")
    .default("http://localhost:3000"),
  
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
    console.error("Invalid environment configuration:");
    console.error(z.prettifyError(result.error));
    process.exit(1);
}

const env  = Object.freeze({
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    mongoUri: result.data.MONGO_URI,
    clientUrl: result.data.CLIENT_URL,
    jwt: {
      accessSecret: result.data.JWT_ACCESS_SECRET,
      accessExpiresIn: result.data.JWT_ACCESS_EXPIRES_IN,
    },
})

export default env;

export const SESSION_COOKIE_NAME = env.nodeEnv === "production" ? "__Host-finance_session" : "finance_session";

// export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;   // The session will last eight hours.

// The cookie will be HTTP-only, meaning frontend JavaScript cannot read the session token.
export const SESSION_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: env.nodeEnv === "production",
  // The deployed frontend (Vercel/localhost) and API (Render) are cross-site.
  // SameSite=None requires Secure, which is enabled above in production.
  sameSite: env.nodeEnv === "production" ? "none" : "strict",
  path: "/",
})

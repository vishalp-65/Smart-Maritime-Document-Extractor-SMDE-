import "dotenv/config";

export interface Config {
    LLM_PROVIDER: string;
    LLM_MODEL: string;
    LLM_API_KEY: string;

    DATABASE_URL: string;
    DATABASE_SSL: boolean;
    NODE_ENV: string;

    PORT: number;
    RATE_LIMIT_WINDOW_MS: number;
    RATE_LIMIT_MAX: number;
    LLM_TIMEOUT_MS: number;
    MAX_FILE_SIZE_BYTES: number;
    APP_VERSION: string;
    OPENROUTER_API_KEY: string;
}

function requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

function getEnvInt(name: string, defaultValue: number): number {
    const raw = process.env[name];
    if (raw === undefined || raw === "") return defaultValue;
    const parsed = parseInt(raw, 10);
    if (isNaN(parsed)) {
        throw new Error(
            `Environment variable ${name} must be an integer, got: ${raw}`,
        );
    }
    return parsed;
}

function getEnvString(name: string, defaultValue: string): string {
    const value = process.env[name];
    return value !== undefined && value !== "" ? value : defaultValue;
}

function getEnvBool(name: string, defaultValue: boolean): boolean {
    const value = process.env[name];
    if (value === undefined || value === "") return defaultValue;
    return value.toLowerCase() === "true" || value === "1";
}

export const config: Config = {
    LLM_API_KEY: requireEnv("LLM_API_KEY"),
    LLM_PROVIDER: getEnvString("LLM_PROVIDER", "openrouter"),
    LLM_MODEL: getEnvString("LLM_MODEL", "google/gemini-2.0-flash-001"),

    DATABASE_URL: requireEnv("DATABASE_URL"),
    DATABASE_SSL: getEnvBool("DATABASE_SSL", false),
    NODE_ENV: getEnvString("NODE_ENV", "production"),

    PORT: getEnvInt("PORT", 3000),
    RATE_LIMIT_WINDOW_MS: getEnvInt("RATE_LIMIT_WINDOW_MS", 60000),
    RATE_LIMIT_MAX: getEnvInt("RATE_LIMIT_MAX", 10),
    LLM_TIMEOUT_MS: getEnvInt("LLM_TIMEOUT_MS", 30000),
    MAX_FILE_SIZE_BYTES: getEnvInt("MAX_FILE_SIZE_BYTES", 10485760),
    APP_VERSION: getEnvString("APP_VERSION", "1.0.0"),
    OPENROUTER_API_KEY: getEnvString("OPENROUTER_API_KEY", ""),
};

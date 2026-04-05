import "dotenv/config";

export interface Config {
    LLM_PROVIDER: string;
    LLM_MODEL: string;
    LLM_API_KEY: string;

    DATABASE_URL: string;

    PORT: number;
    RATE_LIMIT_WINDOW_MS: number;
    RATE_LIMIT_MAX: number;
    LLM_TIMEOUT_MS: number;
    MAX_FILE_SIZE_BYTES: number;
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

export const config: Config = {
    LLM_API_KEY: requireEnv("LLM_API_KEY"),
    LLM_PROVIDER: getEnvString("LLM_PROVIDER", "openai"),
    LLM_MODEL: getEnvString("LLM_MODEL", "gpt-4.1-mini"),

    DATABASE_URL: getEnvString("DATABASE_URL", "./smde.db"),

    PORT: getEnvInt("PORT", 3000),
    RATE_LIMIT_WINDOW_MS: getEnvInt("RATE_LIMIT_WINDOW_MS", 60000),
    RATE_LIMIT_MAX: getEnvInt("RATE_LIMIT_MAX", 10),
    LLM_TIMEOUT_MS: getEnvInt("LLM_TIMEOUT_MS", 30000),
    MAX_FILE_SIZE_BYTES: getEnvInt("MAX_FILE_SIZE_BYTES", 10485760),
};

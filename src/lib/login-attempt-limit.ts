const LOGIN_ATTEMPT_LIMIT_STORAGE_KEY = "snapstrip:login-attempt-limit";

export const MAX_DEVICE_LOGIN_ATTEMPTS = 3;
export const DEVICE_LOGIN_COOLDOWN_MS = 5 * 60 * 1000;

export type LoginAttemptLimitState = {
    failedAttempts: number;
    cooldownUntil: number | null;
};

export const EMPTY_LOGIN_ATTEMPT_LIMIT_STATE: LoginAttemptLimitState = {
    failedAttempts: 0,
    cooldownUntil: null,
};

const persistLoginAttemptLimitState = (state: LoginAttemptLimitState) => {
    try {
        window.localStorage.setItem(
            LOGIN_ATTEMPT_LIMIT_STORAGE_KEY,
            JSON.stringify(state),
        );
    } catch {
        // Authentication still works when durable device storage is unavailable.
    }
};

export const getLoginAttemptLimitState = (
    now = Date.now(),
): LoginAttemptLimitState => {
    try {
        const rawState = window.localStorage.getItem(LOGIN_ATTEMPT_LIMIT_STORAGE_KEY);

        if (!rawState) return EMPTY_LOGIN_ATTEMPT_LIMIT_STATE;

        const storedState = JSON.parse(rawState) as Partial<LoginAttemptLimitState>;
        const failedAttempts = Number.isInteger(storedState.failedAttempts)
            ? Math.min(
                MAX_DEVICE_LOGIN_ATTEMPTS,
                Math.max(0, storedState.failedAttempts as number),
            )
            : 0;
        const cooldownUntil = typeof storedState.cooldownUntil === "number"
            ? storedState.cooldownUntil
            : null;

        if (cooldownUntil !== null && cooldownUntil <= now) {
            clearLoginAttemptLimit();
            return EMPTY_LOGIN_ATTEMPT_LIMIT_STATE;
        }

        return {
            failedAttempts,
            cooldownUntil,
        };
    } catch {
        clearLoginAttemptLimit();
        return EMPTY_LOGIN_ATTEMPT_LIMIT_STATE;
    }
};

export const recordFailedLoginAttempt = (
    now = Date.now(),
): LoginAttemptLimitState => {
    const currentState = getLoginAttemptLimitState(now);

    if (currentState.cooldownUntil && currentState.cooldownUntil > now) {
        return currentState;
    }

    const failedAttempts = Math.min(
        MAX_DEVICE_LOGIN_ATTEMPTS,
        currentState.failedAttempts + 1,
    );
    const nextState: LoginAttemptLimitState = {
        failedAttempts,
        cooldownUntil: failedAttempts >= MAX_DEVICE_LOGIN_ATTEMPTS
            ? now + DEVICE_LOGIN_COOLDOWN_MS
            : null,
    };

    persistLoginAttemptLimitState(nextState);
    return nextState;
};

export const clearLoginAttemptLimit = () => {
    try {
        window.localStorage.removeItem(LOGIN_ATTEMPT_LIMIT_STORAGE_KEY);
    } catch {
        // Ignore storage restrictions such as private-mode quota failures.
    }
};

export const getLoginCooldownRemainingMs = (
    state: LoginAttemptLimitState,
    now = Date.now(),
) => Math.max(0, (state.cooldownUntil ?? 0) - now);

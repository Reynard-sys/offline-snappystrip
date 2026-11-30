const PASSWORD_RESET_COOLDOWN_STORAGE_KEY = "snapstrip:password-reset-cooldown";

export const PASSWORD_RESET_COOLDOWN_MS = 15 * 60 * 1000;

type PasswordResetCooldownState = Record<string, number>;

export const normalizePasswordResetEmail = (email: string) => email.trim().toLowerCase();

const getStoredPasswordResetCooldowns = (
    now = Date.now(),
): PasswordResetCooldownState => {
    try {
        const rawState = window.localStorage.getItem(PASSWORD_RESET_COOLDOWN_STORAGE_KEY);

        if (!rawState) return {};

        const storedState = JSON.parse(rawState) as Partial<PasswordResetCooldownState>;
        const activeEntries = Object.entries(storedState).filter((entry): entry is [string, number] => {
            const [email, cooldownUntil] = entry;

            return Boolean(email) && typeof cooldownUntil === "number" && cooldownUntil > now;
        });

        const activeState = Object.fromEntries(activeEntries);

        if (activeEntries.length !== Object.keys(storedState).length) {
            persistPasswordResetCooldowns(activeState);
        }

        return activeState;
    } catch {
        clearPasswordResetCooldowns();
        return {};
    }
};

const persistPasswordResetCooldowns = (state: PasswordResetCooldownState) => {
    try {
        window.localStorage.setItem(
            PASSWORD_RESET_COOLDOWN_STORAGE_KEY,
            JSON.stringify(state),
        );
    } catch {
        // Password reset still works when durable device storage is unavailable.
    }
};

const clearPasswordResetCooldowns = () => {
    try {
        window.localStorage.removeItem(PASSWORD_RESET_COOLDOWN_STORAGE_KEY);
    } catch {
        // Ignore storage restrictions such as private-mode quota failures.
    }
};

export const getPasswordResetCooldownUntil = (
    email: string,
    now = Date.now(),
) => {
    const normalizedEmail = normalizePasswordResetEmail(email);

    if (!normalizedEmail) return null;

    return getStoredPasswordResetCooldowns(now)[normalizedEmail] ?? null;
};

export const recordPasswordResetCooldown = (
    email: string,
    now = Date.now(),
) => {
    const normalizedEmail = normalizePasswordResetEmail(email);

    if (!normalizedEmail) return null;

    const nextCooldownUntil = now + PASSWORD_RESET_COOLDOWN_MS;
    persistPasswordResetCooldowns({
        ...getStoredPasswordResetCooldowns(now),
        [normalizedEmail]: nextCooldownUntil,
    });

    return nextCooldownUntil;
};

export const getPasswordResetCooldownRemainingMs = (
    email: string,
    now = Date.now(),
) => Math.max(0, (getPasswordResetCooldownUntil(email, now) ?? 0) - now);

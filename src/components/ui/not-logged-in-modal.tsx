"use client";

import Image from "next/image";
import { Eye, EyeOff, X } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ActionButton from "@/components/ui/action-button";
import DefaultButton from "@/components/ui/default-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
    clearLoginAttemptLimit,
    EMPTY_LOGIN_ATTEMPT_LIMIT_STATE,
    getLoginAttemptLimitState,
    getLoginCooldownRemainingMs,
    recordFailedLoginAttempt,
    type LoginAttemptLimitState,
} from "@/lib/login-attempt-limit";
import {
    getPasswordResetCooldownRemainingMs,
    getPasswordResetCooldownUntil,
    recordPasswordResetCooldown,
} from "@/lib/password-reset-cooldown";
import { saveOAuthReturnPath } from "@/components/ui/oauth-redirect-handler";

type AuthMode = "login" | "register";
type AuthFormField = "email" | "password" | "confirmPassword";

type AuthFormState = {
    email: string;
    password: string;
    confirmPassword: string;
};

type NotLoggedInModalProps = {
    onClose: () => void;
    onAuthSuccess?: () => void;
    onBeforeAuthRedirect?: () => Promise<void> | void;
    mobileOnly?: boolean;
};

type AuthPanelProps = {
    onSwitchMode: () => void;
    email: string;
    password: string;
    confirmPassword: string;
    isSubmitting: boolean;
    actionLabel: string;
    isActionDisabled: boolean;
    hasActionError: boolean;
    onEmailChange: (value: string) => void;
    onPasswordChange: (value: string) => void;
    onConfirmPasswordChange: (value: string) => void;
    onGoogleClick: () => void;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
    onForgotPasswordClick?: () => void;
};

const authModeLabels: Record<AuthMode, string> = {
    login: "LOG IN",
    register: "REGISTER",
};

const emptyAuthForm = (): AuthFormState => ({
    email: "",
    password: "",
    confirmPassword: "",
});

const formatCooldown = (remainingMs: number) => {
    const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;

    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};

const getLoginErrorMessage = (error: { code?: string; message: string }) => {
    if (error.code === "invalid_credentials" || error.code === "user_not_found") {
        return "Email/Password not found";
    }

    return error.message;
};

export default function NotLoggedInModal({
    onClose,
    onAuthSuccess,
    onBeforeAuthRedirect,
    mobileOnly = true,
}: NotLoggedInModalProps) {
    const [authMode, setAuthMode] = useState<AuthMode>("login");
    const [authForms, setAuthForms] = useState<Record<AuthMode, AuthFormState>>({
        login: emptyAuthForm(),
        register: emptyAuthForm(),
    });
    const [authErrors, setAuthErrors] = useState<Record<AuthMode, string>>({
        login: "",
        register: "",
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isRegistrationEmailSent, setIsRegistrationEmailSent] = useState(false);
    const [isForgotPasswordMode, setIsForgotPasswordMode] = useState(false);
    const [isPasswordResetLinkSent, setIsPasswordResetLinkSent] = useState(false);
    const [passwordResetCooldownUntil, setPasswordResetCooldownUntil] = useState<number | null>(null);
    const [loginAttemptLimit, setLoginAttemptLimit] = useState<LoginAttemptLimitState>(
        EMPTY_LOGIN_ATTEMPT_LIMIT_STATE,
    );
    const previousCooldownUntilRef = useRef<number | null>(null);

    useEffect(() => {
        const scrollY = window.scrollY;
        const originalOverflow = document.body.style.overflow;
        const originalPosition = document.body.style.position;
        const originalTop = document.body.style.top;
        const originalWidth = document.body.style.width;

        document.body.style.overflow = "hidden";
        document.body.style.position = "fixed";
        document.body.style.top = `-${scrollY}px`;
        document.body.style.width = "100%";

        return () => {
            document.body.style.overflow = originalOverflow;
            document.body.style.position = originalPosition;
            document.body.style.top = originalTop;
            document.body.style.width = originalWidth;
            window.scrollTo(0, scrollY);
        };
    }, []);

    useEffect(() => {
        const syncLoginAttemptLimit = () => {
            setLoginAttemptLimit(getLoginAttemptLimitState());
        };

        syncLoginAttemptLimit();
        window.addEventListener("storage", syncLoginAttemptLimit);

        return () => {
            window.removeEventListener("storage", syncLoginAttemptLimit);
        };
    }, []);

    useEffect(() => {
        if (!loginAttemptLimit.cooldownUntil) return;

        const intervalId = window.setInterval(() => {
            setLoginAttemptLimit(getLoginAttemptLimitState());
        }, 1000);

        return () => {
            window.clearInterval(intervalId);
        };
    }, [loginAttemptLimit.cooldownUntil]);

    useEffect(() => {
        if (
            previousCooldownUntilRef.current
            && !loginAttemptLimit.cooldownUntil
        ) {
            setAuthErrors((currentErrors) => ({
                ...currentErrors,
                login: "",
            }));
        }

        previousCooldownUntilRef.current = loginAttemptLimit.cooldownUntil;
    }, [loginAttemptLimit.cooldownUntil]);

    useEffect(() => {
        if (!isForgotPasswordMode) return;

        const syncPasswordResetCooldown = () => {
            const cooldownUntil = getPasswordResetCooldownUntil(authForms.login.email);

            setPasswordResetCooldownUntil(cooldownUntil);
            setIsPasswordResetLinkSent(Boolean(cooldownUntil));
        };

        syncPasswordResetCooldown();
        window.addEventListener("storage", syncPasswordResetCooldown);

        return () => {
            window.removeEventListener("storage", syncPasswordResetCooldown);
        };
    }, [authForms.login.email, isForgotPasswordMode]);

    useEffect(() => {
        if (!passwordResetCooldownUntil) return;

        const intervalId = window.setInterval(() => {
            const cooldownUntil = getPasswordResetCooldownUntil(authForms.login.email);

            setPasswordResetCooldownUntil(cooldownUntil);
            setIsPasswordResetLinkSent(Boolean(cooldownUntil));
        }, 1000);

        return () => {
            window.clearInterval(intervalId);
        };
    }, [authForms.login.email, passwordResetCooldownUntil]);

    const currentForm = authForms[authMode];
    const currentAuthError = authErrors[authMode];
    const loginCooldownRemainingMs = getLoginCooldownRemainingMs(loginAttemptLimit);
    const isLoginCooldownActive = authMode === "login" && loginCooldownRemainingMs > 0;
    const passwordResetCooldownRemainingMs = isForgotPasswordMode
        ? getPasswordResetCooldownRemainingMs(authForms.login.email)
        : 0;
    const isPasswordResetCooldownActive = passwordResetCooldownRemainingMs > 0;

    const setCurrentAuthError = (message: string) => {
        setAuthErrors((currentErrors) => ({
            ...currentErrors,
            [authMode]: message,
        }));
    };

    const handleFieldChange = (
        mode: AuthMode,
        field: AuthFormField,
        value: string,
    ) => {
        const nextPasswordResetCooldownUntil = field === "email" && mode === "login"
            ? getPasswordResetCooldownUntil(value)
            : passwordResetCooldownUntil;

        setAuthForms((currentForms) => ({
            ...currentForms,
            [mode]: {
                ...currentForms[mode],
                [field]: value,
            },
        }));
        setAuthErrors((currentErrors) => ({
            ...currentErrors,
            [mode]: "",
        }));
        if (mode === "register") {
            setIsRegistrationEmailSent(false);
        }
        setIsPasswordResetLinkSent(Boolean(nextPasswordResetCooldownUntil));
        setPasswordResetCooldownUntil(nextPasswordResetCooldownUntil);
    };

    const handleModeChange = (mode: AuthMode) => {
        setAuthMode(mode);
        setIsRegistrationEmailSent(false);
        setIsForgotPasswordMode(false);
        setIsPasswordResetLinkSent(false);
        setPasswordResetCooldownUntil(null);
    };

    const getRedirectTo = (fallbackPath = "/") => {
        const nextPath = window.location.pathname || fallbackPath;

        return `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    };

    const getSignupRedirectTo = () => getRedirectTo("/");
    const getPasswordResetRedirectTo = () => `${window.location.origin}/auth/callback?type=recovery`;

    const handleGoogleClick = async () => {
        setIsSubmitting(true);
        setCurrentAuthError("");
        setIsRegistrationEmailSent(false);

        try {
            await onBeforeAuthRedirect?.();

            // Save the current page path so OAuthRedirectHandler can navigate
            // back here after Google OAuth — even if Supabase strips ?next= param.
            saveOAuthReturnPath();

            const supabase = createSupabaseBrowserClient();
            const { error } = await supabase.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: getRedirectTo(),
                },
            });

            if (error) {
                setCurrentAuthError(error.message);
                setIsSubmitting(false);
            }
        } catch (error) {
            setCurrentAuthError(error instanceof Error ? error.message : "Google login is unavailable.");
            setIsSubmitting(false);
        }
    };

    const router = useRouter();

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (authMode === "login") {
            const currentLimit = getLoginAttemptLimitState();
            setLoginAttemptLimit(currentLimit);

            if (getLoginCooldownRemainingMs(currentLimit) > 0) {
                return;
            }
        }

        setIsSubmitting(true);
        setCurrentAuthError("");

        try {
            const supabase = createSupabaseBrowserClient();
            const {
                email,
                password,
                confirmPassword,
            } = authForms[authMode];

            if (authMode === "register") {
                if (password !== confirmPassword) {
                    setCurrentAuthError("Passwords do not match.");
                    return;
                }

                await onBeforeAuthRedirect?.();

                const { data, error } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        emailRedirectTo: getSignupRedirectTo(),
                    },
                });

                if (error) {
                    setCurrentAuthError(error.message);
                    return;
                }

                if (data.user && !data.session) {
                    setIsRegistrationEmailSent(true);
                    return;
                }
            } else {
                await onBeforeAuthRedirect?.();

                const { error } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });

                if (error) {
                    const loginErrorMessage = getLoginErrorMessage(error);

                    if (loginErrorMessage !== "Email/Password not found") {
                        const nextLimit = recordFailedLoginAttempt();
                        setLoginAttemptLimit(nextLimit);
                    }

                    setCurrentAuthError(loginErrorMessage);
                    return;
                }

                clearLoginAttemptLimit();
                setLoginAttemptLimit(EMPTY_LOGIN_ATTEMPT_LIMIT_STATE);
                // Refresh server components in-place so the session is synced
                // without navigating away from the current page.
                router.refresh();
            }

            onAuthSuccess?.();
            onClose();
        } catch (error) {
            setCurrentAuthError(error instanceof Error ? error.message : "Authentication is unavailable.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleForgotPasswordClick = () => {
        setAuthMode("login");
        setIsForgotPasswordMode(true);
        const cooldownUntil = getPasswordResetCooldownUntil(authForms.login.email);

        setPasswordResetCooldownUntil(cooldownUntil);
        setIsPasswordResetLinkSent(Boolean(cooldownUntil));
        setCurrentAuthError("");
    };

    const handleForgotPasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        setIsSubmitting(true);
        setCurrentAuthError("");

        try {
            const { email } = authForms.login;
            const existingCooldownUntil = getPasswordResetCooldownUntil(email);

            if (existingCooldownUntil) {
                setPasswordResetCooldownUntil(existingCooldownUntil);
                setIsPasswordResetLinkSent(true);
                return;
            }

            const supabase = createSupabaseBrowserClient();
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: getPasswordResetRedirectTo(),
            });

            if (error) {
                setCurrentAuthError(error.message);
                return;
            }

            const nextCooldownUntil = recordPasswordResetCooldown(email);

            setPasswordResetCooldownUntil(nextCooldownUntil);
            setIsPasswordResetLinkSent(true);
        } catch (error) {
            setCurrentAuthError(error instanceof Error ? error.message : "Password reset is unavailable.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const actionLabel = isForgotPasswordMode
        ? currentAuthError
            ? currentAuthError
            : isPasswordResetCooldownActive
                ? `RESEND IN ${formatCooldown(passwordResetCooldownRemainingMs)}`
                : isSubmitting
                    ? "SENDING..."
                    : "SEND RESET LINK"
        : isLoginCooldownActive
            ? `TRY AGAIN IN ${formatCooldown(loginCooldownRemainingMs)}`
            : currentAuthError
                ? currentAuthError
                : isSubmitting
                    ? authMode === "login" ? "LOGGING IN..." : "REGISTERING..."
                    : authMode === "register" && isRegistrationEmailSent
                        ? "CHECK YOUR EMAIL/SPAM ^^"
                        : authModeLabels[authMode];
    const hasActionError = Boolean(currentAuthError) || isLoginCooldownActive;
    const isActionDisabled = isSubmitting
        || hasActionError
        || (authMode === "register" && isRegistrationEmailSent)
        || (isForgotPasswordMode && (isPasswordResetLinkSent || isPasswordResetCooldownActive));

    const sharedPanelProps = {
        ...currentForm,
        isSubmitting,
        actionLabel,
        isActionDisabled,
        hasActionError,
        onEmailChange: (value: string) => handleFieldChange(authMode, "email", value),
        onPasswordChange: (value: string) => handleFieldChange(authMode, "password", value),
        onConfirmPasswordChange: (value: string) => handleFieldChange(authMode, "confirmPassword", value),
        onGoogleClick: handleGoogleClick,
        onSubmit: handleSubmit,
    };

    return (
        <div className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden overflow-x-hidden bg-[#3D3538]/45 px-[calc(26/412*100vw)] md:px-[calc(26/834*100vw)] py-[calc(16/412*100vw)] md:py-[calc(16/834*100vw)]`}>
            <div className="h-auto max-h-[calc(100dvh-32px)] w-[calc(350/412*100vw)] md:w-[calc(436/834*100vw)] lg:w-[calc(729/1440*var(--dw))] md:max-h-[calc(100dvh-200px)] lg:max-h-[calc(100dvh-100px)] overflow-y-auto overflow-x-hidden overscroll-contain rounded-[calc(16/412*100vw)] md:rounded-[calc(16/834*100vw)] bg-white p-[calc(24/412*100vw)] md:p-[calc(24/834*100vw)] pb-[calc(40/412*100vw)] md:pb-[calc(40/834*100vw)]">
                <div className="flex flex-col items-center gap-[calc(24/412*100vw)] md:gap-[calc(24/834*100vw)] text-center">
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="self-end"
                    >
                        <DefaultButton
                            width="w-[calc(45/412*100vw)] md:w-[calc(45/834*100vw)] lg:w-[calc(57/1440*var(--dw))]"
                            height="h-[calc(28/412*100vw)] md:h-[calc(28/834*100vw)] lg:h-[calc(32/1440*var(--dw))]"
                            bg="bg-[#8F3D3D]"
                            outlineClassName="outline-none"
                            className="flex items-center justify-center"
                        >
                            <span className="flex h-[calc(13/412*100vw)] md:h-[calc(13/834*100vw)] lg:h-[calc(20/1440*var(--dw))] w-[calc(13/412*100vw)] md:w-[calc(13/834*100vw)] lg:w-[calc(20/1440*var(--dw))] items-center justify-center rounded-full bg-white">
                                <X
                                    className="h-[calc(10/412*100vw)] md:h-[calc(10/834*100vw)] lg:h-[calc(15/1440*var(--dw))] w-[calc(10/412*100vw)] md:w-[calc(10/834*100vw)] lg:w-[calc(15/1440*var(--dw))] text-[#8F3D3D]"
                                    strokeWidth={5}
                                />
                            </span>
                        </DefaultButton>
                    </button>
                    <Image
                        src="/ui/hero-title.webp"
                        width={1005}
                        height={270}
                        alt=""
                        loading="eager"
                        unoptimized
                        className="mt-[calc(16/412*100vw)] md:mt-[calc(16/834*100vw)] lg:mt-[calc(0/1440*var(--dw))] w-[calc(230/412*100vw)] md:w-[calc(230/834*100vw)] lg:w-[calc(430/1440*var(--dw))]"
                    />
                    <div className="flex h-[calc(54/412*100vw)] md:h-[calc(54/834*100vw)] lg:h-[calc(54/1440*var(--dw))] w-[calc(350/412*100vw)] md:w-[calc(350/834*100vw)] lg:w-[calc(729/1440*var(--dw))] items-center justify-center border-b-1 border-[#E8E8E4]">
                        <div className="flex h-full w-[calc(268/412*100vw)] md:w-[calc(356/834*100vw)] lg:w-[calc(649/1440*var(--dw))] items-center justify-center">
                            {(["login", "register"] as const).map((mode) => {
                                const isActive = authMode === mode;

                                return (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => handleModeChange(mode)}
                                        className={`flex h-full w-[calc(134/412*100vw)] md:w-[calc(178/834*100vw)] lg:w-[calc(324.5/1440*var(--dw))] items-center justify-center ${isActive ? "border-b-2 border-[#3D568F]" : ""}`}
                                    >
                                        <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-black">
                                            {authModeLabels[mode]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    {isForgotPasswordMode ? (
                        <ForgotPasswordPanel
                            email={authForms.login.email}
                            isSubmitting={isSubmitting}
                            actionLabel={actionLabel}
                            isActionDisabled={isActionDisabled}
                            hasActionError={hasActionError}
                            onEmailChange={(value) => handleFieldChange("login", "email", value)}
                            onBackToLogin={() => {
                                setIsForgotPasswordMode(false);
                                setIsRegistrationEmailSent(false);
                                setIsPasswordResetLinkSent(false);
                                setPasswordResetCooldownUntil(null);
                                setCurrentAuthError("");
                            }}
                            onSubmit={handleForgotPasswordSubmit}
                        />
                    ) : authMode === "login" ? (
                        <LoginPanel
                            {...sharedPanelProps}
                            onSwitchMode={() => handleModeChange("register")}
                            onForgotPasswordClick={handleForgotPasswordClick}
                        />
                    ) : (
                        <RegisterPanel
                            {...sharedPanelProps}
                            onSwitchMode={() => handleModeChange("login")}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}

function LoginPanel({
    onSwitchMode,
    email,
    password,
    isSubmitting,
    actionLabel,
    isActionDisabled,
    hasActionError,
    onEmailChange,
    onPasswordChange,
    onGoogleClick,
    onSubmit,
    onForgotPasswordClick,
}: AuthPanelProps) {
    return (
        <form onSubmit={onSubmit} className="mt-[calc(16/412*100vw)] md:mt-[calc(8/834*100vw)] lg:mt-[calc(8/1440*var(--dw))] flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
            <div className="flex w-[calc(268/412*100vw)] md:w-[calc(356/834*100vw)] lg:w-[calc(649/1440*var(--dw))] flex-col items-start gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C]">
                    EMAIL ADDRESS
                </h3>
                <input
                    type="email"
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                    required
                    className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-1 border-[#E8E8E4] bg-[#F4F4F2] px-[calc(12/412*100vw)] md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C] outline-none"
                />
            </div>
            <div className="flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
                <PasswordInput
                    id="login-password"
                    label="PASSWORD"
                    value={password}
                    onChange={onPasswordChange}
                    autoComplete="current-password"
                    labelAction={(
                        <button
                            type="button"
                            onClick={onForgotPasswordClick}
                            className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D568F]"
                        >
                            Forgot password?
                        </button>
                    )}
                />
            </div>
            <AuthDivider />
            <GoogleAuthButton onClick={onGoogleClick} disabled={isSubmitting} />
            <AuthActionButton
                label={actionLabel}
                disabled={isActionDisabled}
                hasError={hasActionError}
            />
            <div className="flex w-full items-center justify-center gap-[calc(4/412*100vw)] md:gap-[calc(4/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]">
                <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-normal text-[#47464C]">
                    No account yet?
                </span>
                <button
                    type="button"
                    onClick={onSwitchMode}
                    className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D568F] underline"
                >
                    Register here
                </button>
            </div>
        </form>
    );
}

function ForgotPasswordPanel({
    email,
    isSubmitting,
    actionLabel,
    isActionDisabled,
    hasActionError,
    onEmailChange,
    onBackToLogin,
    onSubmit,
}: {
    email: string;
    isSubmitting: boolean;
    actionLabel: string;
    isActionDisabled: boolean;
    hasActionError: boolean;
    onEmailChange: (value: string) => void;
    onBackToLogin: () => void;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
    return (
        <form onSubmit={onSubmit} className="mt-[calc(16/412*100vw)] md:mt-[calc(8/834*100vw)] lg:mt-[calc(8/1440*var(--dw))] flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
            <div className="flex w-[calc(268/412*100vw)] md:w-[calc(356/834*100vw)] lg:w-[calc(649/1440*var(--dw))] flex-col items-start gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C]">
                    EMAIL ADDRESS
                </h3>
                <input
                    type="email"
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                    required
                    disabled={isSubmitting}
                    className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-1 border-[#E8E8E4] bg-[#F4F4F2] px-[calc(12/412*100vw)] md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C] outline-none disabled:opacity-70"
                />
            </div>
            <AuthActionButton
                label={actionLabel}
                disabled={isActionDisabled}
                hasError={hasActionError}
            />
            <button
                type="button"
                onClick={onBackToLogin}
                disabled={isSubmitting}
                className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D568F] underline disabled:opacity-70"
            >
                Back to log in
            </button>
        </form>
    );
}

function RegisterPanel({
    onSwitchMode,
    email,
    password,
    confirmPassword,
    isSubmitting,
    actionLabel,
    isActionDisabled,
    hasActionError,
    onEmailChange,
    onPasswordChange,
    onConfirmPasswordChange,
    onGoogleClick,
    onSubmit,
}: AuthPanelProps) {
    return (
        <form onSubmit={onSubmit} className="mt-[calc(16/412*100vw)] md:mt-[calc(8/834*100vw)] lg:mt-[calc(8/1440*var(--dw))] flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
            <div className="flex w-[calc(268/412*100vw)] md:w-[calc(356/834*100vw)] lg:w-[calc(649/1440*var(--dw))] flex-col items-start gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                <h3 className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C]">
                    ENTER YOUR EMAIL ADDRESS
                </h3>
                <input
                    type="email"
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                    required
                    className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-1 border-[#E8E8E4] bg-[#F4F4F2] px-[calc(12/412*100vw)] md:px-[calc(12/834*100vw)] lg:px-[calc(12/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C] outline-none"
                />
            </div>
            <PasswordInput
                id="register-password"
                label="PASSWORD"
                value={password}
                onChange={onPasswordChange}
                autoComplete="new-password"
            />
            <PasswordInput
                id="register-confirm-password"
                label="CONFIRM PASSWORD"
                value={confirmPassword}
                onChange={onConfirmPasswordChange}
                autoComplete="new-password"
            />
            <AuthDivider />
            <GoogleAuthButton onClick={onGoogleClick} disabled={isSubmitting} />
            <AuthActionButton
                label={actionLabel}
                disabled={isActionDisabled}
                hasError={hasActionError}
            />
            <div className="flex w-full items-center justify-center gap-[calc(4/412*100vw)] md:gap-[calc(4/834*100vw)] lg:gap-[calc(4/1440*var(--dw))]">
                <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-normal text-[#47464C]">
                    Already have an account?
                </span>
                <button
                    type="button"
                    onClick={onSwitchMode}
                    className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#3D568F] underline"
                >
                    Log in here
                </button>
            </div>
        </form>
    );
}

function PasswordInput({
    id,
    label,
    value,
    onChange,
    autoComplete,
    labelAction,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: "current-password" | "new-password";
    labelAction?: ReactNode;
}) {
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);

    return (
        <div className="flex w-[calc(268/412*100vw)] md:w-[calc(356/834*100vw)] lg:w-[calc(649/1440*var(--dw))] flex-col items-start gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
            <div className="flex w-full items-center justify-between">
                <label
                    htmlFor={id}
                    className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C]"
                >
                    {label}
                </label>
                {labelAction}
            </div>
            <div className="relative w-full">
                <input
                    id={id}
                    type={isPasswordVisible ? "text" : "password"}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    autoComplete={autoComplete}
                    required
                    className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-1 border-[#E8E8E4] bg-[#F4F4F2] pl-[calc(12/412*100vw)] md:pl-[calc(12/834*100vw)] lg:pl-[calc(12/1440*var(--dw))] pr-[calc(46/412*100vw)] md:pr-[calc(46/834*100vw)] lg:pr-[calc(46/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold text-[#47464C] outline-none"
                />
                <button
                    type="button"
                    onClick={() => setIsPasswordVisible((currentValue) => !currentValue)}
                    aria-label={isPasswordVisible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
                    aria-pressed={isPasswordVisible}
                    className="absolute inset-y-0 right-0 flex w-[calc(44/412*100vw)] md:w-[calc(44/834*100vw)] lg:w-[calc(44/1440*var(--dw))] items-center justify-center text-[#78767D]"
                >
                    {isPasswordVisible ? (
                        <EyeOff
                            aria-hidden="true"
                            className="h-[calc(20/412*100vw)] md:h-[calc(20/834*100vw)] lg:h-[calc(20/1440*var(--dw))] w-[calc(20/412*100vw)] md:w-[calc(20/834*100vw)] lg:w-[calc(20/1440*var(--dw))]"
                            strokeWidth={2}
                        />
                    ) : (
                        <Eye
                            aria-hidden="true"
                            className="h-[calc(20/412*100vw)] md:h-[calc(20/834*100vw)] lg:h-[calc(20/1440*var(--dw))] w-[calc(20/412*100vw)] md:w-[calc(20/834*100vw)] lg:w-[calc(20/1440*var(--dw))]"
                            strokeWidth={2}
                        />
                    )}
                </button>
            </div>
        </div>
    );
}

function AuthDivider() {
    return (
        <div className="flex w-full items-center gap-[calc(12/412*100vw)] md:gap-[calc(12/834*100vw)] lg:gap-[calc(12/1440*var(--dw))]">
            <div className="h-px flex-1 bg-[#49454F]" />
            <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-medium text-[#6B7280]">
                OR
            </span>
            <div className="h-px flex-1 bg-[#49454F]" />
        </div>
    );
}

function AuthActionButton({
    label,
    disabled,
    hasError,
}: {
    label: string;
    disabled: boolean;
    hasError: boolean;
}) {
    return (
        <button
            type="submit"
            disabled={disabled}
            className="mt-[calc(24/412*100vw)] md:mt-[calc(24/834*100vw)] lg:mt-[calc(24/1440*var(--dw))]"
        >
            <ActionButton
                width="w-full"
                height={hasError
                    ? "h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(55/1440*var(--dw))]"
                    : "h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(55/1440*var(--dw))]"
                }
                color={hasError ? "bg-[#F6F6F6]" : "bg-[#3D568F]"}
                shadow="shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)] sm:shadow-[8px_8px_0px_0px_rgba(61,86,143,1),inset_-4px_-4px_8px_0px_rgba(0,0,0,0.25)] md:shadow-[4px_4px_0px_0px_rgba(61,86,143,1),inset_-2px_-2px_4px_0px_rgba(0,0,0,0.25)]"
            >
                <span
                    className={hasError
                        ? "font-quicksand text-[calc(11/412*100vw)] md:text-[calc(13/834*100vw)] lg:text-[calc(18/1440*var(--dw))] font-bold leading-[calc(14/412*100vw)] md:leading-[calc(16/834*100vw)] lg:leading-[calc(18/1440*var(--dw))] text-[#8D8D8D]"
                        : "font-happy text-[calc(18/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-normal text-white [-webkit-text-stroke:calc(1/412*100vw)_#4F4448] md:[-webkit-text-stroke:calc(1/834*100vw)_#4F4448] lg:[-webkit-text-stroke:calc(1/1440*var(--dw))_#4F4448]"
                    }
                >
                    {label}
                </span>
            </ActionButton>
        </button>
    );
}

function GoogleAuthButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="flex h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(55/1440*var(--dw))] w-full items-center justify-center gap-[calc(10/412*100vw)] md:gap-[calc(24/834*100vw)] lg:gap-[calc(24/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-1 border-[#E8E8E4] bg-[#F4F4F2] disabled:opacity-70"
        >
            <GoogleLogo />
            <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(18/834*100vw)] lg:text-[calc(24/1440*var(--dw))] font-medium text-[#47464C]">
                Continue with Google
            </span>
        </button>
    );
}

function GoogleLogo() {
    return (
        <svg
            aria-hidden="true"
            className="h-[calc(18/412*100vw)] md:h-[calc(23/834*100vw)] lg:h-[calc(28/1440*var(--dw))] w-[calc(18/412*100vw)] md:w-[calc(23/834*100vw)] lg:w-[calc(28/1440*var(--dw))]"
            viewBox="0 0 18 18"
        >
            <path
                fill="#4285F4"
                d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
            />
            <path
                fill="#34A853"
                d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A9 9 0 0 0 9 18Z"
            />
            <path
                fill="#FBBC05"
                d="M3.97 10.72A5.41 5.41 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.94H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.06l3.01-2.34Z"
            />
            <path
                fill="#EA4335"
                d="M9 3.58c1.32 0 2.5.46 3.44 1.35l2.58-2.58C13.46.9 11.42 0 9 0A9 9 0 0 0 .96 4.94l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58Z"
            />
        </svg>
    );
}

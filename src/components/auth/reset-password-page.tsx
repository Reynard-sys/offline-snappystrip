"use client";

import type { CSSProperties, FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import ActionButton from "@/components/ui/action-button";
import DefaultButton from "@/components/ui/default-button";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ResetStatus = "loading" | "ready" | "saving" | "success" | "invalid";

const INVALID_LINK_MESSAGE = "This reset link is invalid or expired. Request a new one and try again.";

const hasRecoveryHint = () => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));

    return (
        searchParams.get("recovery") === "1"
        || searchParams.get("type") === "recovery"
        || hashParams.get("type") === "recovery"
        || Boolean(searchParams.get("code"))
        || Boolean(searchParams.get("token_hash"))
        || Boolean(hashParams.get("access_token"))
        || Boolean(hashParams.get("refresh_token"))
        || Boolean(hashParams.get("error_description"))
        || Boolean(searchParams.get("error_description"))
        || Boolean(searchParams.get("authError"))
    );
};

const getAuthErrorMessage = () => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));

    return (
        hashParams.get("error_description")
        || searchParams.get("error_description")
        || searchParams.get("authError")
    );
};

export default function ResetPasswordPage() {
    const router = useRouter();
    const [supabase] = useState(() => {
        try {
            return createSupabaseBrowserClient();
        } catch {
            return null;
        }
    });
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);
    const [status, setStatus] = useState<ResetStatus>(() => supabase ? "loading" : "invalid");
    const [message, setMessage] = useState(() => supabase
        ? "Checking your reset link..."
        : "Authentication is unavailable right now.");
    const readyRef = useRef(false);

    useEffect(() => {
        if (!supabase) return;
        if (!hasRecoveryHint()) {
            router.replace("/");
            return;
        }

        let isMounted = true;
        let invalidTimeoutId: number | null = null;

        const markReady = () => {
            if (!isMounted || readyRef.current) return;
            if (invalidTimeoutId) {
                window.clearTimeout(invalidTimeoutId);
            }
            readyRef.current = true;
            setStatus("ready");
            setMessage("Enter your new password.");
        };

        const markInvalid = (nextMessage: string) => {
            if (!isMounted || readyRef.current) return;
            setStatus("invalid");
            setMessage(nextMessage);
        };

        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session) {
                markReady();
            }
        });

        const checkSession = async () => {
            const { data: sessionData } = await supabase.auth.getSession();

            if (sessionData.session && hasRecoveryHint()) {
                markReady();
                return;
            }

            const authErrorMessage = getAuthErrorMessage();

            if (authErrorMessage) {
                markInvalid(authErrorMessage);
                return;
            }

            invalidTimeoutId = window.setTimeout(() => {
                if (!isMounted || readyRef.current) return;
                markInvalid(INVALID_LINK_MESSAGE);
            }, 1200);
        };

        void checkSession();

        return () => {
            isMounted = false;
            if (invalidTimeoutId) {
                window.clearTimeout(invalidTimeoutId);
            }
            data.subscription.unsubscribe();
        };
    }, [router, supabase]);

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!supabase || status === "loading" || status === "invalid") return;

        if (password.length < 8) {
            setStatus("ready");
            setMessage("Password must be at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            setStatus("ready");
            setMessage("Passwords do not match.");
            return;
        }

        setStatus("saving");
        setMessage("");

        const { error } = await supabase.auth.updateUser({ password });

        if (error) {
            setStatus("ready");
            setMessage(error.message);
            return;
        }

        setStatus("success");
        setMessage("Password updated. Redirecting home...");
        window.setTimeout(() => {
            router.replace("/");
        }, 1200);
    };

    const canSubmit = status === "ready" || status === "saving";

    return (
        <main
            className="flex min-h-screen items-center justify-center bg-[#e7ebff] px-[calc(26/412*100vw)] py-[calc(40/412*100vw)] md:px-[calc(64/834*100vw)] md:py-[calc(72/834*100vw)] lg:px-[calc(120/1440*var(--dw))] lg:py-[calc(96/1440*var(--dw))] [--stripe-width:calc(34/412*100vw)] [--stripe-gap:calc(14/412*100vw)] md:[--stripe-width:calc(33/834*100vw)] md:[--stripe-gap:calc(16/834*100vw)] lg:[--stripe-width:calc(66.5/1440*var(--dw))] lg:[--stripe-gap:calc(32/1440*var(--dw))]"
            style={
                {
                    backgroundImage: "linear-gradient(to right, #dce3f6 0 var(--stripe-width), transparent var(--stripe-width) 100%)",
                    backgroundSize: "calc(var(--stripe-width) + var(--stripe-gap)) 100%",
                    backgroundRepeat: "repeat",
                    backgroundPosition: "-1rem 0",
                } as CSSProperties
            }
        >
            <section className="w-[calc(360/412*100vw)] md:w-[calc(520/834*100vw)] lg:w-[calc(520/1440*var(--dw))] rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] bg-white px-[calc(24/412*100vw)] py-[calc(32/412*100vw)] md:px-[calc(40/834*100vw)] md:py-[calc(40/834*100vw)] lg:px-[calc(40/1440*var(--dw))] lg:py-[calc(40/1440*var(--dw))] outline-[calc(1/412*100vw)] md:outline-[calc(1/834*100vw)] lg:outline-[calc(1/1440*var(--dw))] outline-offset-[-1px] outline-stone-700">
                <div className="flex flex-col gap-[calc(24/412*100vw)] md:gap-[calc(24/834*100vw)] lg:gap-[calc(24/1440*var(--dw))]">
                    <div className="flex flex-col gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                        <p className="font-quicksand text-[calc(12/412*100vw)] md:text-[calc(12/834*100vw)] lg:text-[calc(12/1440*var(--dw))] font-bold uppercase tracking-[0.08em] text-[#3D568F]">
                            Password Reset
                        </p>
                        <h1 className="font-happy text-[calc(40/412*100vw)] md:text-[calc(46/834*100vw)] lg:text-[calc(48/1440*var(--dw))] leading-[0.95] text-[#4F4448]">
                            Choose a new password
                        </h1>
                        <p className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(14/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold leading-[calc(20/412*100vw)] md:leading-[calc(20/834*100vw)] lg:leading-[calc(22/1440*var(--dw))] text-[#47464C]">
                            {message}
                        </p>
                    </div>

                    {canSubmit ? (
                        <form onSubmit={handleSubmit} className="flex flex-col gap-[calc(16/412*100vw)] md:gap-[calc(16/834*100vw)] lg:gap-[calc(16/1440*var(--dw))]">
                            <label className="flex flex-col gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                                <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold text-[#47464C]">
                                    NEW PASSWORD
                                </span>
                                <div className="relative w-full">
                                    <input
                                        type={isPasswordVisible ? "text" : "password"}
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        autoComplete="new-password"
                                        required
                                        disabled={status === "saving"}
                                        className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-[calc(1/412*100vw)] md:border-[calc(1/834*100vw)] lg:border-[calc(1/1440*var(--dw))] border-[#E8E8E4] bg-[#F4F4F2] pl-[calc(12/412*100vw)] md:pl-[calc(12/834*100vw)] lg:pl-[calc(12/1440*var(--dw))] pr-[calc(46/412*100vw)] md:pr-[calc(46/834*100vw)] lg:pr-[calc(46/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold text-[#47464C] outline-none disabled:opacity-70"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsPasswordVisible((currentValue) => !currentValue)}
                                        aria-label={isPasswordVisible ? "Hide new password" : "Show new password"}
                                        aria-pressed={isPasswordVisible}
                                        disabled={status === "saving"}
                                        className="absolute inset-y-0 right-0 flex w-[calc(44/412*100vw)] md:w-[calc(44/834*100vw)] lg:w-[calc(44/1440*var(--dw))] items-center justify-center text-[#78767D] disabled:opacity-70"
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
                            </label>

                            <label className="flex flex-col gap-[calc(8/412*100vw)] md:gap-[calc(8/834*100vw)] lg:gap-[calc(8/1440*var(--dw))]">
                                <span className="font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold text-[#47464C]">
                                    CONFIRM PASSWORD
                                </span>
                                <div className="relative w-full">
                                    <input
                                        type={isConfirmPasswordVisible ? "text" : "password"}
                                        value={confirmPassword}
                                        onChange={(event) => setConfirmPassword(event.target.value)}
                                        autoComplete="new-password"
                                        required
                                        disabled={status === "saving"}
                                        className="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))] w-full rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))] border-[calc(1/412*100vw)] md:border-[calc(1/834*100vw)] lg:border-[calc(1/1440*var(--dw))] border-[#E8E8E4] bg-[#F4F4F2] pl-[calc(12/412*100vw)] md:pl-[calc(12/834*100vw)] lg:pl-[calc(12/1440*var(--dw))] pr-[calc(46/412*100vw)] md:pr-[calc(46/834*100vw)] lg:pr-[calc(46/1440*var(--dw))] font-quicksand text-[calc(14/412*100vw)] md:text-[calc(16/834*100vw)] lg:text-[calc(16/1440*var(--dw))] font-bold text-[#47464C] outline-none disabled:opacity-70"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsConfirmPasswordVisible((currentValue) => !currentValue)}
                                        aria-label={isConfirmPasswordVisible ? "Hide confirm password" : "Show confirm password"}
                                        aria-pressed={isConfirmPasswordVisible}
                                        disabled={status === "saving"}
                                        className="absolute inset-y-0 right-0 flex w-[calc(44/412*100vw)] md:w-[calc(44/834*100vw)] lg:w-[calc(44/1440*var(--dw))] items-center justify-center text-[#78767D] disabled:opacity-70"
                                    >
                                        {isConfirmPasswordVisible ? (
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
                            </label>

                            <button
                                type="submit"
                                disabled={status === "saving"}
                                className="mt-[calc(8/412*100vw)] md:mt-[calc(8/834*100vw)] lg:mt-[calc(8/1440*var(--dw))]"
                            >
                                <ActionButton
                                    width="w-full"
                                    height="h-[calc(56/412*100vw)] md:h-[calc(56/834*100vw)] lg:h-[calc(56/1440*var(--dw))]"
                                    color="bg-[#3D568F]"
                                    className="rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]"
                                >
                                    <span className="font-happy text-[calc(22/412*100vw)] md:text-[calc(22/834*100vw)] lg:text-[calc(28/1440*var(--dw))] leading-none text-white">
                                        {status === "saving" ? "UPDATING..." : "UPDATE PASSWORD"}
                                    </span>
                                </ActionButton>
                            </button>
                        </form>
                    ) : (
                        <button type="button" onClick={() => router.replace("/")}>
                            <DefaultButton
                                width="w-full"
                                height="h-[calc(48/412*100vw)] md:h-[calc(48/834*100vw)] lg:h-[calc(48/1440*var(--dw))]"
                                bg="bg-[#3D568F]"
                                rounded="rounded-[calc(8/412*100vw)] md:rounded-[calc(8/834*100vw)] lg:rounded-[calc(8/1440*var(--dw))]"
                                outlineClassName="outline-none"
                            >
                                Back Home
                            </DefaultButton>
                        </button>
                    )}
                </div>
            </section>
        </main>
    );
}

"use client";

type InlineScriptProps = {
    html: string;
    id?: string;
};

export default function InlineScript({ html, id }: InlineScriptProps) {
    return (
        <script
            id={id}
            type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}

import { z } from "zod";

export const mediaTypeSchema = z.enum(["video", "final_image", "custom_design"]);
export const mediaSourceSchema = z.enum(["render", "video", "custom_design"]);

export const createUploadUrlSchema = z.object({
    mediaType: mediaTypeSchema,
    mimeType: z.string().min(1),
    sizeBytes: z.number().int().positive(),
    source: mediaSourceSchema,
    replaceAssetId: z.string().uuid().nullable().optional(),
}).superRefine((value, ctx) => {
    const expectedSourceByType: Record<z.infer<typeof mediaTypeSchema>, z.infer<typeof mediaSourceSchema>> = {
        final_image: "render",
        video: "video",
        custom_design: "custom_design",
    };
    const expectedSource = expectedSourceByType[value.mediaType];

    if (value.source !== expectedSource) {
        ctx.addIssue({
            code: "custom",
            path: ["source"],
            message: `${value.mediaType} uploads must use source ${expectedSource}.`,
        });
    }
});

export const createDownloadLinkSchema = z.object({
    assetId: z.string().uuid(),
    purpose: z.enum(["qr", "email", "direct"]),
});

const deviceTimeZoneSchema = z.string().trim().min(1).max(100).refine((value) => {
    try {
        new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
        return true;
    } catch {
        return false;
    }
}, "Invalid device timezone.");

const stripModeSchema = z.enum(["IG story", "Standard 3", "Standard 4"]);

export const sendEmailSchema = z.object({
    assetId: z.string().uuid(),
    assetSessionToken: z.string().min(32).max(2_048),
    videoAssetId: z.string().uuid().optional(),
    recipientEmail: z.string().trim().email(),
    deviceTimeZone: deviceTimeZoneSchema.optional(),
    stripMode: stripModeSchema.optional(),
});

export const sendDirectImageEmailSchema = z.object({
    recipientEmail: z.string().trim().email(),
    videoAssetId: z.string().uuid().optional(),
    deviceTimeZone: deviceTimeZoneSchema.optional(),
    stripMode: stripModeSchema.optional(),
});

export const saveStripSchema = z.object({
    name: z.string().trim().min(1).max(80).optional(),
    preferredName: z.string().trim().min(1).max(80).optional(),
    selectedMode: stripModeSchema,
    editorMode: z.enum(["minimalist", "premade", "uploaded", "custom", "collab"]),
    finalStripConfig: z.record(z.string(), z.unknown()),
    customDesignAssetId: z.string().uuid().nullable().optional(),
});

export const renameStripSchema = z.object({
    name: z.string().trim().min(1).max(80),
});

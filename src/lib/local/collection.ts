import { decryptJsonValue, encryptJsonValue } from "@/lib/backend/encryption";
import { isExpired } from "@/lib/backend/http";
import {
    attachCustomDesignUrlToConfig,
    normalizeStripConfigForStorage,
} from "@/lib/backend/strip-config";
import { resolveUniqueStripName } from "@/lib/strip-name";
import { getLocalDatabase } from "./db";
import type { LocalEnv } from "./paths";
import {
    countSavedStripReferencesToAsset,
    createSavedStrip,
    deleteSavedStrip,
    getMediaAssetById,
    getSavedStripById,
    listMediaAssetsByIds,
    listSavedStripsByOwner,
    markMediaAssetDeleted,
    type MediaAssetRecord,
    updateMediaAsset,
    updateSavedStrip,
} from "./repositories";
import {
    deleteMediaFile,
    type MediaFileStat,
    statMediaFile,
} from "./storage";

export class CollectionAssetUnavailableError extends Error {
    constructor(message = "Custom design asset is not available for this account.") {
        super(message);
        this.name = "CollectionAssetUnavailableError";
    }
}

export class SavedStripNotFoundError extends Error {
    constructor(message = "Saved strip was not found.") {
        super(message);
        this.name = "SavedStripNotFoundError";
    }
}

export class SavedStripDecryptError extends Error {
    constructor(message = "Could not decrypt saved strip.") {
        super(message);
        this.name = "SavedStripDecryptError";
    }
}

export type LocalCollectionStrip = {
    id: string;
    name: string;
    editorMode: string;
    selectedMode: string;
    finalStripConfig: unknown;
    customDesignAssetId: string | null;
    createdAt: string;
    updatedAt: string;
};

export type SaveLocalStripInput = {
    ownerId: string;
    preferredName?: string;
    selectedMode: string;
    editorMode: string;
    finalStripConfig: Record<string, unknown>;
    customDesignAssetId?: string | null;
};

export type UpdateLocalStripInput = {
    id: string;
    ownerId: string;
    selectedMode: string;
    editorMode: string;
    finalStripConfig: Record<string, unknown>;
    customDesignAssetId?: string | null;
};

export type DeleteLocalStripResult = {
    ok: true;
    id: string;
    orphanedAssetId: string | null;
    orphanedAssetFileRemoved: boolean;
};

export type ResolvedCollectionAsset = {
    asset: MediaAssetRecord;
    fileStat: MediaFileStat;
};

export function createCollectionAssetUrl(assetId: string): string {
    return `/api/collection/assets/${encodeURIComponent(assetId)}`;
}

export function decodeSavedStripConfig(rawConfig: string): unknown {
    let parsed: unknown;

    try {
        parsed = JSON.parse(rawConfig);
    } catch (error) {
        throw new SavedStripDecryptError(
            error instanceof Error ? error.message : "Stored strip config is not valid JSON.",
        );
    }

    try {
        return decryptJsonValue(parsed);
    } catch (error) {
        throw new SavedStripDecryptError(
            error instanceof Error ? error.message : "Could not decrypt saved strip.",
        );
    }
}

function isUsableCustomDesignAsset(
    asset: MediaAssetRecord | null,
    ownerId: string,
): asset is MediaAssetRecord {
    return Boolean(
        asset
        && asset.owner_id === ownerId
        && asset.media_type === "custom_design"
        && !asset.deleted_at
        && !isExpired(asset.expires_at),
    );
}

async function assertCustomDesignAssetReadyOnDisk(
    assetId: string,
    ownerId: string,
    env: LocalEnv,
): Promise<MediaAssetRecord> {
    const asset = getMediaAssetById(assetId, env);

    if (!isUsableCustomDesignAsset(asset, ownerId)) {
        throw new CollectionAssetUnavailableError();
    }

    const fileStat = await statMediaFile({
        bucket: asset.bucket,
        objectKey: asset.object_key,
        env,
    }).catch(() => null);

    if (!fileStat) {
        throw new CollectionAssetUnavailableError("Custom design asset file is missing from local storage.");
    }

    return asset;
}

function claimOrphanedCustomDesignAssetInTx(
    assetId: string,
    ownerId: string,
    env: LocalEnv,
): MediaAssetRecord | null {
    if (countSavedStripReferencesToAsset(assetId, env) > 0) {
        return null;
    }

    const asset = getMediaAssetById(assetId, env);

    if (
        !asset
        || asset.owner_id !== ownerId
        || asset.media_type !== "custom_design"
        || asset.deleted_at
    ) {
        return null;
    }

    const marked = markMediaAssetDeleted(asset.id, new Date().toISOString(), env);
    return marked ? asset : null;
}

async function removeOrphanedAssetFileFromDisk(
    asset: Pick<MediaAssetRecord, "id" | "bucket" | "object_key">,
    env: LocalEnv,
): Promise<boolean> {
    try {
        return await deleteMediaFile({
            bucket: asset.bucket,
            objectKey: asset.object_key,
            env,
        });
    } catch {
        // Revert soft-delete and expire immediately so periodic cleanup retries disk removal.
        updateMediaAsset(
            asset.id,
            {
                deletedAt: null,
                expiresAt: new Date().toISOString(),
            },
            env,
        );
        return false;
    }
}

export async function listLocalSavedStrips(
    ownerId: string,
    env: LocalEnv = process.env,
): Promise<LocalCollectionStrip[]> {
    const savedStrips = listSavedStripsByOwner(ownerId, env);
    const assetIds = Array.from(
        new Set(
            savedStrips
                .map((strip) => strip.custom_design_asset_id)
                .filter((id): id is string => Boolean(id)),
        ),
    );

    const availableAssetIds = new Set<string>();

    if (assetIds.length > 0) {
        const assets = listMediaAssetsByIds(assetIds, env);
        const usableAssets = assets.filter((asset) => isUsableCustomDesignAsset(asset, ownerId));

        await Promise.all(
            usableAssets.map(async (asset) => {
                const fileStat = await statMediaFile({
                    bucket: asset.bucket,
                    objectKey: asset.object_key,
                    env,
                }).catch(() => null);

                if (fileStat) {
                    availableAssetIds.add(asset.id);
                }
            }),
        );
    }

    return savedStrips.map((strip) => {
        const finalStripConfig = decodeSavedStripConfig(strip.final_strip_config);
        const customDesignUrl = strip.custom_design_asset_id
            && availableAssetIds.has(strip.custom_design_asset_id)
            ? createCollectionAssetUrl(strip.custom_design_asset_id)
            : null;

        return {
            id: strip.id,
            name: strip.name,
            editorMode: strip.editor_mode,
            selectedMode: strip.selected_mode,
            finalStripConfig: attachCustomDesignUrlToConfig(
                finalStripConfig,
                customDesignUrl,
                strip.custom_design_asset_id,
            ),
            customDesignAssetId: strip.custom_design_asset_id,
            createdAt: strip.created_at,
            updatedAt: strip.updated_at,
        };
    });
}

export async function saveLocalStrip(
    input: SaveLocalStripInput,
    env: LocalEnv = process.env,
): Promise<{ id: string; name: string; createdAt: string; updatedAt: string }> {
    const normalizedAssetId = input.customDesignAssetId ?? null;

    if (normalizedAssetId) {
        await assertCustomDesignAssetReadyOnDisk(normalizedAssetId, input.ownerId, env);
    }

    const normalizedConfig = normalizeStripConfigForStorage(
        input.finalStripConfig,
        normalizedAssetId,
    );
    const encryptedConfig = encryptJsonValue(normalizedConfig);
    const db = getLocalDatabase(env);

    const insertTx = db.transaction(() => {
        if (normalizedAssetId) {
            const currentAsset = getMediaAssetById(normalizedAssetId, env);

            if (!isUsableCustomDesignAsset(currentAsset, input.ownerId)) {
                throw new CollectionAssetUnavailableError();
            }

            if (currentAsset.expires_at !== null) {
                updateMediaAsset(normalizedAssetId, { expiresAt: null }, env);
            }
        }

        const existingStrips = listSavedStripsByOwner(input.ownerId, env);
        const nextStripName = resolveUniqueStripName(input.preferredName, existingStrips);

        return createSavedStrip(
            {
                ownerId: input.ownerId,
                name: nextStripName,
                editorMode: input.editorMode,
                selectedMode: input.selectedMode,
                finalStripConfig: encryptedConfig,
                customDesignAssetId: normalizedAssetId,
            },
            env,
        );
    });

    const savedStrip = insertTx();

    return {
        id: savedStrip.id,
        name: savedStrip.name,
        createdAt: savedStrip.created_at,
        updatedAt: savedStrip.updated_at,
    };
}

export function renameLocalStrip(
    {
        id,
        ownerId,
        name,
    }: {
        id: string;
        ownerId: string;
        name: string;
    },
    env: LocalEnv = process.env,
): { id: string; name: string; updatedAt: string } {
    const db = getLocalDatabase(env);

    const renameTx = db.transaction(() => {
        const existing = getSavedStripById(id, env);

        if (!existing || existing.owner_id !== ownerId) {
            throw new SavedStripNotFoundError();
        }

        const updated = updateSavedStrip(id, { name }, env);

        if (!updated) {
            throw new SavedStripNotFoundError();
        }

        return updated;
    });

    const updated = renameTx();

    return {
        id: updated.id,
        name: updated.name,
        updatedAt: updated.updated_at,
    };
}

export async function updateLocalStrip(
    input: UpdateLocalStripInput,
    env: LocalEnv = process.env,
): Promise<{
    id: string;
    name: string;
    updatedAt: string;
    orphanedAssetId: string | null;
    orphanedAssetFileRemoved: boolean;
}> {
    const normalizedAssetId = input.customDesignAssetId ?? null;

    if (normalizedAssetId) {
        await assertCustomDesignAssetReadyOnDisk(normalizedAssetId, input.ownerId, env);
    }

    const normalizedConfig = normalizeStripConfigForStorage(
        input.finalStripConfig,
        normalizedAssetId,
    );
    const encryptedConfig = encryptJsonValue(normalizedConfig);
    const db = getLocalDatabase(env);

    const updateTx = db.transaction(() => {
        const existing = getSavedStripById(input.id, env);

        if (!existing || existing.owner_id !== input.ownerId) {
            throw new SavedStripNotFoundError();
        }

        if (normalizedAssetId) {
            const currentAsset = getMediaAssetById(normalizedAssetId, env);

            if (!isUsableCustomDesignAsset(currentAsset, input.ownerId)) {
                throw new CollectionAssetUnavailableError();
            }

            if (currentAsset.expires_at !== null) {
                updateMediaAsset(normalizedAssetId, { expiresAt: null }, env);
            }
        }

        const updated = updateSavedStrip(
            input.id,
            {
                editorMode: input.editorMode,
                selectedMode: input.selectedMode,
                finalStripConfig: encryptedConfig,
                customDesignAssetId: normalizedAssetId,
            },
            env,
        );

        if (!updated) {
            throw new SavedStripNotFoundError();
        }

        let orphanedAsset: MediaAssetRecord | null = null;

        if (
            existing.custom_design_asset_id
            && existing.custom_design_asset_id !== normalizedAssetId
        ) {
            orphanedAsset = claimOrphanedCustomDesignAssetInTx(
                existing.custom_design_asset_id,
                input.ownerId,
                env,
            );
        }

        return {
            updated,
            orphanedAsset,
        };
    });

    const { updated, orphanedAsset } = updateTx();
    const orphanedAssetFileRemoved = orphanedAsset
        ? await removeOrphanedAssetFileFromDisk(orphanedAsset, env)
        : false;

    return {
        id: updated.id,
        name: updated.name,
        updatedAt: updated.updated_at,
        orphanedAssetId: orphanedAsset?.id ?? null,
        orphanedAssetFileRemoved,
    };
}

export async function deleteLocalStrip(
    {
        id,
        ownerId,
    }: {
        id: string;
        ownerId: string;
    },
    env: LocalEnv = process.env,
): Promise<DeleteLocalStripResult> {
    const db = getLocalDatabase(env);

    const deleteTx = db.transaction(() => {
        const existing = getSavedStripById(id, env);

        if (!existing || existing.owner_id !== ownerId) {
            throw new SavedStripNotFoundError();
        }

        const deleted = deleteSavedStrip(id, ownerId, env);

        if (!deleted) {
            throw new SavedStripNotFoundError();
        }

        const orphanedAsset = existing.custom_design_asset_id
            ? claimOrphanedCustomDesignAssetInTx(
                existing.custom_design_asset_id,
                ownerId,
                env,
            )
            : null;

        return orphanedAsset;
    });

    const orphanedAsset = deleteTx();
    const orphanedAssetFileRemoved = orphanedAsset
        ? await removeOrphanedAssetFileFromDisk(orphanedAsset, env)
        : false;

    return {
        ok: true,
        id,
        orphanedAssetId: orphanedAsset?.id ?? null,
        orphanedAssetFileRemoved,
    };
}

export async function resolveLocalCollectionAsset(
    {
        assetId,
        ownerId,
    }: {
        assetId: string;
        ownerId: string;
    },
    env: LocalEnv = process.env,
): Promise<ResolvedCollectionAsset | null> {
    const trimmedAssetId = assetId.trim();

    if (!trimmedAssetId) {
        return null;
    }

    const asset = getMediaAssetById(trimmedAssetId, env);

    if (!isUsableCustomDesignAsset(asset, ownerId)) {
        return null;
    }

    const fileStat = await statMediaFile({
        bucket: asset.bucket,
        objectKey: asset.object_key,
        env,
    }).catch(() => null);

    if (!fileStat) {
        return null;
    }

    return {
        asset,
        fileStat,
    };
}

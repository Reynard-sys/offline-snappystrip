import {
    CopyObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand,
    PutObjectCommand,
    S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { SIGNED_DOWNLOAD_TTL_SECONDS, SIGNED_UPLOAD_TTL_SECONDS } from "./constants";

let r2Client: S3Client | null = null;

export function getR2Client() {
    if (!r2Client) {
        const accountId = process.env.R2_ACCOUNT_ID;
        const accessKeyId = process.env.R2_ACCESS_KEY_ID;
        const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

        if (!accountId || !accessKeyId || !secretAccessKey) {
            throw new Error("Missing R2 environment variables.");
        }

        r2Client = new S3Client({
            region: "auto",
            endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
            credentials: {
                accessKeyId,
                secretAccessKey,
            },
        });
    }
    return r2Client;
}

export function getR2TempBucket() {
    const bucket = process.env.R2_BUCKET_TEMP;

    if (!bucket) {
        throw new Error("Missing R2_BUCKET_TEMP.");
    }

    return bucket;
}

export function getR2CollectionBucket() {
    const bucket = process.env.R2_BUCKET_COLLECTION;

    if (!bucket) {
        throw new Error("Missing R2_BUCKET_COLLECTION.");
    }

    return bucket;
}

export async function createPresignedUploadUrl({
    bucket,
    objectKey,
    contentType,
    expiresIn = SIGNED_UPLOAD_TTL_SECONDS,
}: {
    bucket: string;
    objectKey: string;
    contentType: string;
    expiresIn?: number;
}) {
    return getSignedUrl(
        getR2Client(),
        new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            ContentType: contentType,
        }),
        { expiresIn },
    );
}

export async function createPresignedDownloadUrl({
    bucket,
    objectKey,
    contentType,
    filename,
    expiresIn = SIGNED_DOWNLOAD_TTL_SECONDS,
}: {
    bucket: string;
    objectKey: string;
    contentType?: string;
    filename?: string;
    expiresIn?: number;
}) {
    return getSignedUrl(
        getR2Client(),
        new GetObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            ResponseContentType: contentType,
            ResponseContentDisposition: filename
                ? `attachment; filename="${filename.replace(/"/g, "")}"`
                : undefined,
        }),
        { expiresIn },
    );
}

export async function getR2ObjectBuffer({
    bucket,
    objectKey,
}: {
    bucket: string;
    objectKey: string;
}) {
    const response = await getR2Client().send(
        new GetObjectCommand({
            Bucket: bucket,
            Key: objectKey,
        }),
    );
    const body = response.Body;

    if (!body) {
        throw new Error("R2 object has no response body.");
    }

    if (
        typeof body === "object"
        && "transformToByteArray" in body
        && typeof body.transformToByteArray === "function"
    ) {
        return Buffer.from(await body.transformToByteArray());
    }

    const chunks: Buffer[] = [];

    for await (const chunk of body as AsyncIterable<Uint8Array>) {
        chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
}

export async function putR2Object({
    bucket,
    objectKey,
    body,
    contentType,
}: {
    bucket: string;
    objectKey: string;
    body: Buffer | Uint8Array;
    contentType: string;
}) {
    await getR2Client().send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey,
            Body: body,
            ContentType: contentType,
        }),
    );
}

export async function deleteR2Object({
    bucket,
    objectKey,
}: {
    bucket: string;
    objectKey: string;
}) {
    await getR2Client().send(
        new DeleteObjectCommand({
            Bucket: bucket,
            Key: objectKey,
        }),
    );
}

export async function copyR2Object({
    sourceBucket,
    sourceObjectKey,
    destinationBucket,
    destinationObjectKey,
    contentType,
}: {
    sourceBucket: string;
    sourceObjectKey: string;
    destinationBucket: string;
    destinationObjectKey: string;
    contentType?: string;
}) {
    await getR2Client().send(
        new CopyObjectCommand({
            Bucket: destinationBucket,
            Key: destinationObjectKey,
            CopySource: `${sourceBucket}/${sourceObjectKey}`,
            ContentType: contentType,
        }),
    );
}

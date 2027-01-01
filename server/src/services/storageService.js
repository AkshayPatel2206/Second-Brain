const fs = require("fs/promises");
const path = require("path");
const { Readable } = require("stream");
const {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const SERVER_ROOT = path.resolve(__dirname, "../../");
const LOCAL_UPLOADS_DIR = path.resolve(SERVER_ROOT, "uploads");

const getStorageProvider = () => {
    return (process.env.STORAGE_PROVIDER || "local").toLowerCase();
};

const isS3Key = (storageKey) => {
    return Boolean(storageKey) && !storageKey.startsWith("uploads/");
};

const sanitizeFilename = (filename = "document") => {
    return path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, "_");
};

let cachedS3Client = null;

const getS3Client = () => {
    if (cachedS3Client) return cachedS3Client;

    const bucket = process.env.S3_BUCKET;
    const region = process.env.S3_REGION || "auto";

    if (!bucket) {
        throw new Error("S3_BUCKET environment variable is required for S3 storage");
    }

    const config = { region };

    if (process.env.S3_ENDPOINT) {
        config.endpoint = process.env.S3_ENDPOINT;
        config.forcePathStyle = true;
    }

    if (process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
        config.credentials = {
            accessKeyId: process.env.S3_ACCESS_KEY_ID,
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
        };
    }

    cachedS3Client = new S3Client(config);
    return cachedS3Client;
};

const resolveLocalPath = (storageKey) => {
    const resolved = path.resolve(SERVER_ROOT, storageKey);
    if (!resolved.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
        throw new Error("Invalid local storage path");
    }
    return resolved;
};

const saveFile = async ({ buffer, originalname, mimetype, userId }) => {
    const safeName = sanitizeFilename(originalname);
    const uniqueName = `${Date.now()}-${safeName}`;

    if (getStorageProvider() === "s3") {
        const s3 = getS3Client();
        const storageKey = `documents/${userId}/${uniqueName}`;

        await s3.send(
            new PutObjectCommand({
                Bucket: process.env.S3_BUCKET,
                Key: storageKey,
                Body: buffer,
                ContentType: mimetype,
            })
        );

        return { storageKey };
    }

    await fs.mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
    const storageKey = `uploads/${uniqueName}`;
    const targetPath = resolveLocalPath(storageKey);

    await fs.writeFile(targetPath, buffer);
    return { storageKey };
};

const getSignedDownloadUrl = async (storageKey, expiresInSeconds = 300) => {
    if (!isS3Key(storageKey)) {
        return null;
    }

    const s3 = getS3Client();
    const command = new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: storageKey,
    });

    return getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
};

const sendFileToResponse = async (res, storageKey, { mimetype, filename } = {}) => {
    if (!storageKey) {
        return res.status(404).json({
            success: false,
            message: "File not found",
        });
    }

    if (getStorageProvider() === "s3" || isS3Key(storageKey)) {
        const s3 = getS3Client();
        const response = await s3.send(
            new GetObjectCommand({
                Bucket: process.env.S3_BUCKET,
                Key: storageKey,
            })
        );

        if (mimetype) {
            res.setHeader("Content-Type", mimetype);
        }
        if (filename) {
            res.setHeader(
                "Content-Disposition",
                `inline; filename="${sanitizeFilename(filename)}"`
            );
        }

        const bodyStream =
            response.Body instanceof Readable
                ? response.Body
                : Readable.fromWeb(response.Body.transformToWebStream());

        bodyStream.on("error", (streamErr) => {
            console.error("S3 read stream error:", streamErr);
            if (!res.headersSent) {
                res.status(500).json({
                    success: false,
                    message: "Failed to stream document",
                });
            } else {
                res.end();
            }
        });

        return bodyStream.pipe(res);
    }

    const absolutePath = resolveLocalPath(storageKey);

    return res.sendFile(absolutePath, (error) => {
        if (error && !res.headersSent) {
            console.error("View document error:", error);
            res.status(error.statusCode || 500).json({
                success: false,
                message: "Failed to retrieve document",
            });
        }
    });
};

const deleteFile = async (storageKey) => {
    if (!storageKey) return;

    if (getStorageProvider() === "s3" || isS3Key(storageKey)) {
        const s3 = getS3Client();
        await s3.send(
            new DeleteObjectCommand({
                Bucket: process.env.S3_BUCKET,
                Key: storageKey,
            })
        );
        return;
    }

    const absolutePath = resolveLocalPath(storageKey);
    try {
        await fs.unlink(absolutePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

module.exports = {
    saveFile,
    sendFileToResponse,
    getSignedDownloadUrl,
    deleteFile,
};

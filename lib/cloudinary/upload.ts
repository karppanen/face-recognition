// lib/cloudinary/upload.ts
import cloudinary from "./config";

interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

/**
 * Upload image to Cloudinary from base64 string
 * @param base64Image - Base64 encoded image string (with or without data URI prefix)
 * @param folder - Cloudinary folder name (default: 'profile_photos')
 * @returns Cloudinary upload result with secure_url and public_id
 */
export async function uploadImageToCloudinary(
  base64Image: string,
  folder: string = "profile_photos",
): Promise<CloudinaryUploadResult> {
  try {
    const result = await cloudinary.uploader.upload(base64Image, {
      folder: folder,
      resource_type: "image",
      transformation: [
        { width: 500, height: 500, crop: "limit" }, // Resize jika terlalu besar
        { quality: "auto" }, // Optimasi otomatis
        { fetch_format: "auto" }, // Format terbaik (WebP, dll)
      ],
    });

    return result;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    throw new Error(`Cloudinary upload failed: ${error.message}`);
  }
}

/**
 * Delete image from Cloudinary
 * @param publicId - Cloudinary public_id of the image
 */
export async function deleteImageFromCloudinary(
  publicId: string,
): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error(`Failed to delete image from Cloudinary: ${error.message}`);
    // Don't throw error, just log it
  }
}

/**
 * Extract public_id from Cloudinary URL
 * @param url - Cloudinary image URL
 * @returns public_id or null
 */
export function extractPublicIdFromUrl(url: string): string | null {
  try {
    const regex = /\/([^\/]+)\.(jpg|jpeg|png|gif|webp)$/;
    const match = url.match(regex);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

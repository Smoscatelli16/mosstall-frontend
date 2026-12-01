// lib/imageUpload.ts
import { getSupabaseClient } from './authSession';

const SUPABASE_BUCKET = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'avatars';
const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/dpydplv3x/image/upload';
const CLOUDINARY_PRESET = 'mosstall_uploads';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export interface ManualCropRegion {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
}

export const compressImageToWebP = async (
  file: File,
  options: {
    maxSize?: number;
    squareCrop?: boolean;
    quality?: number;
    cropRegion?: ManualCropRegion;
  } = {}
): Promise<File> => {
  const { maxSize = 512, squareCrop = true, quality = 0.85, cropRegion } = options;

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Formato no soportado. Usá una imagen JPG, PNG o WebP.');
  }

  const imageBitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Tu navegador no soporta el procesamiento de imágenes.');

  if (cropRegion) {
    const targetSide = Math.min(Math.round(Math.max(cropRegion.sWidth, cropRegion.sHeight)), maxSize);
    canvas.width = Math.max(128, targetSide);
    canvas.height = Math.max(128, targetSide);
    ctx.drawImage(
      imageBitmap,
      cropRegion.sx,
      cropRegion.sy,
      cropRegion.sWidth,
      cropRegion.sHeight,
      0,
      0,
      canvas.width,
      canvas.height
    );
  } else if (squareCrop) {
    const side = Math.min(imageBitmap.width, imageBitmap.height);
    const sx = (imageBitmap.width - side) / 2;
    const sy = (imageBitmap.height - side) / 2;
    const targetSide = Math.min(side, maxSize);

    canvas.width = targetSide;
    canvas.height = targetSide;
    ctx.drawImage(imageBitmap, sx, sy, side, side, 0, 0, targetSide, targetSide);
  } else {
    const scale = Math.min(1, maxSize / Math.max(imageBitmap.width, imageBitmap.height));
    canvas.width = Math.round(imageBitmap.width * scale);
    canvas.height = Math.round(imageBitmap.height * scale);
    ctx.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', quality)
  );

  if (!blob) throw new Error('Error al comprimir la imagen a WebP.');

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
};

export const uploadImageAsset = async (
  rawFile: File,
  folder: 'user-avatars' | 'store-logos',
  cropRegion?: ManualCropRegion
): Promise<string> => {
  const compressedFile = await compressImageToWebP(rawFile, {
    maxSize: 512,
    squareCrop: true,
    quality: 0.85,
    cropRegion,
  });

  // 1. Intento principal: Supabase Storage
  try {
    const supabase = getSupabaseClient();
    const filePath = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 10)}.webp`;
    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(filePath, compressedFile, {
        contentType: 'image/webp',
        upsert: true,
      });

    if (!uploadError) {
      const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(filePath);
      if (data?.publicUrl) {
        return data.publicUrl;
      }
    }
  } catch {
    // Fallback silencioso a Cloudinary
  }

  // 2. Respaldo automático: Cloudinary
  const formData = new FormData();
  formData.append('file', compressedFile);
  formData.append('upload_preset', CLOUDINARY_PRESET);
  formData.append('folder', `mosstall_${folder}`);

  const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  if (!cloudRes.ok) {
    throw new Error('No se pudo subir la imagen. Intentá nuevamente.');
  }

  const cloudData = await cloudRes.json();
  if (!cloudData.secure_url) {
    throw new Error('Respuesta inválida del servidor de imágenes.');
  }

  return cloudData.secure_url as string;
};
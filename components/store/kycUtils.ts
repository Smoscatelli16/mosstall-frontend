// components/store/kycUtils.ts
import Tesseract from 'tesseract.js';
import { getSupabaseClient } from '../../lib/authSession';
import { compressImageToWebP } from '../../lib/imageUpload';

const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/dpydplv3x/image/upload';
const CLOUDINARY_PRESET = 'mosstall_uploads';

export const uploadKycEvidenceFile = async (rawFile: File, label: string): Promise<string> => {
  let processedFile: File = rawFile;
  try {
    processedFile = await compressImageToWebP(rawFile, {
      maxSize: 1280,
      squareCrop: false,
      quality: 0.85,
    });
  } catch {
    processedFile = rawFile;
  }

  try {
    const supabase = getSupabaseClient();
    const bucket = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'avatars';
    const filePath = `kyc-docs/${label}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}.webp`;
    const { error } = await supabase.storage.from(bucket).upload(filePath, processedFile, {
      contentType: processedFile.type || 'image/webp',
      upsert: true,
    });
    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
      if (data?.publicUrl) return data.publicUrl;
    }
  } catch {
    // Respaldo automático a Cloudinary
  }

  const formData = new FormData();
  formData.append('file', processedFile);
  formData.append('upload_preset', CLOUDINARY_PRESET);
  formData.append('folder', 'mosstall_kyc_docs');

  const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  if (!cloudRes.ok) {
    throw new Error('No se pudo subir la imagen de verificación.');
  }

  const cloudData = await cloudRes.json();
  if (!cloudData.secure_url) {
    throw new Error('Respuesta inválida al subir documento KYC.');
  }
  return cloudData.secure_url as string;
};

export const validateDocumentOCR = async (file: File, cuilOrDniStr: string): Promise<boolean> => {
  try {
    const {
      data: { text },
    } = await Tesseract.recognize(file, 'spa');
    const upperText = text.toUpperCase();

    const digitsOnly = cuilOrDniStr.replace(/\D/g, '');
    const coreDNI = digitsOnly.length === 11 ? digitsOnly.substring(2, 10) : digitsOnly;

    const keywords = [
      'REPÚBLICA',
      'REPUBLICA',
      'ARGENTINA',
      'MERCOSUR',
      'REGISTRO',
      'TRAMITE',
      'NACIONAL',
      'DNI',
    ];
    const hasKeyword = keywords.some((kw) => upperText.includes(kw));
    const hasDNI = coreDNI.length >= 7 && upperText.includes(coreDNI);

    return hasKeyword || hasDNI;
  } catch {
    return false;
  }
};
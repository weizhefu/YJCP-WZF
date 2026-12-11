import { Capacitor, registerPlugin } from '@capacitor/core';

interface ImageImportPlugin {
  pick(): Promise<{ cancelled: true } | { name: string; data: string }>;
}

const ImageImport = registerPlugin<ImageImportPlugin>('ImageImport');

export const usesNativePhotoPicker = Capacitor.getPlatform() === 'android';

export async function pickNativePhoto(): Promise<File | null> {
  const result = await ImageImport.pick();
  if ('cancelled' in result) return null;

  const binary = atob(result.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], result.name);
}

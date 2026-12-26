/**
 * Reads an image selected from a mobile gallery/camera or desktop file picker,
 * resizes it proportionally on canvas, and returns a compact JPEG data URL
 * suitable for localStorage persistence and instant offline rendering.
 */
export function readAndCompressImageFile(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 1000;
  const maxHeight = options?.maxHeight ?? 1000;
  const quality = options?.quality ?? 0.78;

  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Nenhum arquivo selecionado.'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem válido (JPG, PNG, WebP).'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('A imagem é muito grande (máximo 15 MB).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function getCustomAvatar(): string {
  try {
    return localStorage.getItem('lifehub_custom_avatar') || '';
  } catch {
    return '';
  }
}

export function setCustomAvatar(dataUrl: string) {
  try {
    if (dataUrl) {
      localStorage.setItem('lifehub_custom_avatar', dataUrl);
    } else {
      localStorage.removeItem('lifehub_custom_avatar');
    }
    window.dispatchEvent(new Event('lifehub_avatar_updated'));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  } catch {
    // ignore storage quota issues
  }
}

/**
 * Utility to process, downscale, and convert an image File to a base64 Data URL.
 * Automatically limits max dimensions to 1600px for optimal speed and memory efficiency on mobile devices.
 */
export async function processImageFile(file: File): Promise<{ data: string; mimeType: string; name: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) {
        return reject(new Error("Failed to read image file"));
      }

      const img = new Image();
      img.onload = () => {
        const MAX_DIMENSION = 1600;
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          if (width > height) {
            height = Math.round((height * MAX_DIMENSION) / width);
            width = MAX_DIMENSION;
          } else {
            width = Math.round((width * MAX_DIMENSION) / height);
            height = MAX_DIMENSION;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          // If canvas context fails, fallback to raw base64
          return resolve({
            data: result,
            mimeType: file.type || "image/jpeg",
            name: file.name,
          });
        }

        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
        const compressedDataUrl = canvas.toDataURL(mimeType, 0.85);

        resolve({
          data: compressedDataUrl,
          mimeType,
          name: file.name,
        });
      };

      img.onerror = () => {
        // If image loading fails in Image(), fallback to raw data
        resolve({
          data: result,
          mimeType: file.type || "image/jpeg",
          name: file.name,
        });
      };

      img.src = result;
    };

    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

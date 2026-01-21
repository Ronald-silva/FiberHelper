
/**
 * Utility to add a watermark overlay to a base64 image
 */
export async function watermarkImage(
  dataUrl: string, 
  text: string, 
  timestamp: string
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      canvas.width = img.width;
      canvas.height = img.height;

      // Draw original image
      ctx.drawImage(img, 0, 0);

      // Setup watermark style
      const fontSize = Math.floor(canvas.width / 30);
      ctx.font = `bold ${fontSize}px sans-serif`;
      
      const padding = 20;
      const lines = [text, `Data: ${timestamp}`];
      
      // Draw semi-transparent background for text
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      const bgHeight = (lines.length * fontSize * 1.2) + (padding * 2);
      ctx.fillRect(0, canvas.height - bgHeight, canvas.width, bgHeight);

      // Draw text
      ctx.fillStyle = 'white';
      ctx.textBaseline = 'bottom';
      
      lines.forEach((line, index) => {
        ctx.fillText(
          line, 
          padding, 
          canvas.height - padding - ((lines.length - 1 - index) * fontSize * 1.2)
        );
      });

      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.src = dataUrl;
  });
}

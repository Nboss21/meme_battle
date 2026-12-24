function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/**
 * Generates a PNG card with the meme image + bold winning caption footer and triggers download.
 * Throws a user-friendly error if the remote image host blocks canvas export (CORS).
 */
export async function downloadMemeCard({
  imageUrl,
  captionText,
  authorName,
  battleLabel,
}: {
  imageUrl: string;
  captionText: string;
  authorName?: string;
  battleLabel: string;
}): Promise<void> {
  const img = new Image();
  img.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load image for download (remote host may block export).'));
    img.src = imageUrl;
  });

  const width = 900;
  const maxImgHeight = 680;
  const scale = Math.min((width - 64) / img.naturalWidth, maxImgHeight / img.naturalHeight, 1.5);
  const drawW = Math.round(img.naturalWidth * scale);
  const drawH = Math.round(img.naturalHeight * scale);

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Canvas is not supported in this browser.');
  mCtx.font = 'bold 30px "Space Grotesk", system-ui, sans-serif';
  const captionLines = wrapText(mCtx, `"${captionText}"`, width - 96);
  const captionAreaH = captionLines.length * 40 + (authorName ? 68 : 42);
  const headerH = 66;
  const totalH = headerH + drawH + 40 + captionAreaH + 32;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser.');

  // Cream neo-brutalist background
  ctx.fillStyle = '#FFF9E8';
  ctx.fillRect(0, 0, width, totalH);

  // Header bar
  ctx.fillStyle = '#FFDA24';
  ctx.fillRect(0, 0, width, headerH);
  ctx.strokeStyle = '#191919';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(width, headerH);
  ctx.stroke();

  ctx.fillStyle = '#191919';
  ctx.font = '900 28px "Bowlby One SC", Impact, sans-serif';
  ctx.fillText('MEME BATTLE', 32, 43);
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px "Space Mono", monospace';
  ctx.fillText(battleLabel, width - 32, 41);
  ctx.textAlign = 'left';

  // Meme image framed
  const imgX = Math.round((width - drawW) / 2);
  const imgY = headerH + 24;
  ctx.fillStyle = '#191919';
  ctx.fillRect(imgX + 6, imgY + 6, drawW, drawH);
  ctx.drawImage(img, imgX, imgY, drawW, drawH);
  ctx.strokeStyle = '#191919';
  ctx.lineWidth = 4;
  ctx.strokeRect(imgX, imgY, drawW, drawH);

  // Winning caption box
  const boxX = 32;
  const boxY = imgY + drawH + 24;
  const boxW = width - 64;
  ctx.fillStyle = '#191919';
  ctx.fillRect(boxX + 6, boxY + 6, boxW, captionAreaH);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(boxX, boxY, boxW, captionAreaH);
  ctx.strokeStyle = '#191919';
  ctx.lineWidth = 4;
  ctx.strokeRect(boxX, boxY, boxW, captionAreaH);

  ctx.fillStyle = '#191919';
  ctx.font = 'bold 30px "Space Grotesk", system-ui, sans-serif';
  captionLines.forEach((line, i) => {
    ctx.fillText(line, boxX + 24, boxY + 42 + i * 40);
  });
  if (authorName) {
    ctx.font = 'bold 20px "Space Mono", monospace';
    ctx.fillStyle = '#444444';
    ctx.fillText(`— ${authorName}`, boxX + 24, boxY + captionAreaH - 18);
  }

  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/png');
  } catch {
    throw new Error('This remote image host blocks PNG export. Uploaded images support direct download!');
  }

  const link = document.createElement('a');
  link.download = `meme-battle-${battleLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  link.href = dataUrl;
  link.click();
}

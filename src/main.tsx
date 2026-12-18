import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import shtsLogo from './assets/shts-logo.webp';
import './styles/plant.css';

function applySagaFavicon() {
  const img = new Image();
  img.onload = () => {
    const size = 64;
    const radius = 14;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Crisp white rounded badge matching .brand-logo so the blue SHTS emblem stays vivid on both dark & light browser tabs
    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(size - radius, 0);
    ctx.quadraticCurveTo(size, 0, size, radius);
    ctx.lineTo(size, size - radius);
    ctx.quadraticCurveTo(size, size, size - radius, size);
    ctx.lineTo(radius, size);
    ctx.quadraticCurveTo(0, size, 0, size - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.drawImage(img, -2, -2, size + 4, size + 4);
    ctx.restore();

    ctx.strokeStyle = '#dbe4f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    const pngUrl = canvas.toDataURL('image/png');
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]').forEach((link) => {
      link.type = 'image/png';
      link.sizes.value = '64x64';
      link.href = pngUrl;
    });
  };
  img.src = shtsLogo;
}

applySagaFavicon();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

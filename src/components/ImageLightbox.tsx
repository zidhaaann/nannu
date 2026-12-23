import React, { useEffect } from 'react';
import { Download, Lock, X } from 'lucide-react';

interface ImageLightboxProps {
  src: string;
  caption?: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({ src, caption, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = src;
    a.download = `nannu-photo-${Date.now()}.webp`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col animate-pop-in"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between px-4 py-3 safe-top"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-xs text-neutral-300">
          <Lock className="w-3.5 h-3.5 text-emerald-400" />
          <span>Decrypted locally in your browser</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            aria-label="Download photo"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-4 min-h-0">
        <img
          src={src}
          alt={caption || 'Shared photo'}
          className="max-h-full max-w-full object-contain rounded-xl shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
        {caption && (
          <p
            className="mt-4 max-w-lg text-center text-sm text-neutral-200 bg-white/10 px-4 py-2 rounded-full"
            onClick={(e) => e.stopPropagation()}
          >
            {caption}
          </p>
        )}
      </div>
    </div>
  );
};

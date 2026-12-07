import { useState } from 'react';
import {
  Award,
  Compass,
  Cpu,
  Droplets,
  Flame,
  Grid,
  Hammer,
  Key,
  Layers,
  Paintbrush,
  Shield,
  Sparkles,
  Trees,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';

export function MoroccanStarSVG({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        transform="rotate(45 32 32)"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <circle cx="32" cy="32" r="6" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

export function ProfessionIcon({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case 'hammer':
    case 'brick':
      return <Hammer className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'droplets':
      return <Droplets className={className} />;
    case 'paintbrush':
      return <Paintbrush className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'grid':
      return <Grid className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'trees':
      return <Trees className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'key':
      return <Key className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'award':
      return <Award className={className} />;
    default:
      return <Wrench className={className} />;
  }
}

export function CraftImage({
  src,
  alt,
  fallbackTitle,
  iconKey = 'wrench',
  className = 'w-full h-full object-cover',
}: {
  src?: string;
  alt: string;
  fallbackTitle: string;
  iconKey?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-[#0B3B2B] zellige-grid-bg flex flex-col items-center justify-center p-4 text-center text-[#FAF9F6]">
        <div className="w-12 h-12 rounded-xl border border-[#C6973F]/40 bg-[#082A1E] flex items-center justify-center text-[#C6973F] mb-2">
          <ProfessionIcon iconKey={iconKey} className="w-6 h-6" />
        </div>
        <span className="text-xs font-medium text-[#FAF9F6]/85 line-clamp-1 max-w-[180px]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

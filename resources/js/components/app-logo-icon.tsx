import { cn } from '@/lib/utils';
import { ImgHTMLAttributes } from 'react';

export default function AppLogoIcon({ className, alt = 'ScaleGrid Encuestas', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
    return <img src="/logo.png" alt={alt} className={cn('object-contain', className)} {...props} />;
}

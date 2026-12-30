import Image from "next/image";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className = "" }: BrandLogoProps) {
  return (
    <Image
      src="/hosteloop-logo.png"
      alt="HosteLoop logo"
      width={791}
      height={638}
      sizes="40px"
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

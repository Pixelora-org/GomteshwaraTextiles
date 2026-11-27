import Image from "next/image";

export function ListingImage({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  if (!src?.startsWith("https://")) {
    return (
      <div
        className={`flex items-end bg-accent px-3 py-3 text-sm font-medium text-accent-foreground ${className ?? ""}`}
        aria-hidden={src ? undefined : true}
      >
        {src ? alt : null}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={600}
      unoptimized
      className={className}
    />
  );
}

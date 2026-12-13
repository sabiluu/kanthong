interface KanthongIconProps {
  className?: string;
  rounded?: boolean;
}

const CREAM_PATH =
  "M 112 139 A 16 16 0 0 1 128 123 L 191 123 A 26 26 0 0 1 217 149 L 217 229 L 358.25 323.17 A 55.59 55.59 0 0 1 327.41 425 L 180 425 A 68 68 0 0 1 112 357 Z";

const GOLD_PATH =
  "M 347.65 109.15 A 31.25 31.25 0 0 1 401 131.25 L 401 179.27 A 44 44 0 0 1 388.11 210.39 L 320.3 278.2 L 254.56 234.38 A 19 19 0 0 1 251.67 205.13 Z";

export function KanthongIcon({
  className = "h-10 w-10",
  rounded = true,
}: KanthongIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      role="img"
      aria-label="Logo Kanthong"
      className={className}
    >
      <rect
        width="512"
        height="512"
        rx={rounded ? 112 : 0}
        fill="#104C2E"
      />
      <path d={CREAM_PATH} fill="#FFF7E7" />
      <path d={GOLD_PATH} fill="#F6BE64" />
    </svg>
  );
}

interface KanthongLogoProps {
  size?: "md" | "lg";
  className?: string;
}

export function KanthongLogo({
  size = "lg",
  className = "",
}: KanthongLogoProps) {
  const isLarge = size === "lg";
  return (
    <div
      className={`inline-flex items-center select-none ${
        isLarge ? "gap-3.5" : "gap-3"
      } ${className}`}
    >
      <KanthongIcon
        className={`shrink-0 shadow-xs ${
          isLarge ? "h-16 w-16 rounded-[18px]" : "h-14 w-14 rounded-2xl"
        }`}
      />
      <div className="flex flex-col text-left">
        <span
          className={`font-extrabold tracking-[-0.03em] text-[#104C2E] leading-none ${
            isLarge ? "text-[34px]" : "text-[28px]"
          }`}
        >
          Kanthong
        </span>
        <span
          className={`font-medium text-[#57534E] leading-snug ${
            isLarge ? "mt-1.5 text-[12.5px]" : "mt-1 text-[11.5px]"
          }`}
        >
          Satu catatan uang untuk seluruh keluarga.
        </span>
      </div>
    </div>
  );
}

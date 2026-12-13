import {
  Briefcase,
  Clapperboard,
  CreditCard,
  Droplets,
  Ellipsis,
  Fuel,
  Gift,
  GraduationCap,
  HandHeart,
  HeartHandshake,
  HeartPulse,
  Home,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Store,
  Tag,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  Users,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  "shopping-basket": ShoppingBasket,
  utensils: Utensils,
  fuel: Fuel,
  zap: Zap,
  droplets: Droplets,
  wifi: Wifi,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  users: Users,
  gift: Gift,
  "hand-heart": HandHeart,
  "credit-card": CreditCard,
  home: Home,
  shirt: Shirt,
  clapperboard: Clapperboard,
  ellipsis: Ellipsis,
  briefcase: Briefcase,
  store: Store,
  wallet: Wallet,
  sparkles: Sparkles,
  "heart-handshake": HeartHandshake,
  tag: Tag,
};

export const AVAILABLE_ICONS: Array<{ key: string; label: string }> = [
  { key: "shopping-basket", label: "Belanja" },
  { key: "utensils", label: "Makan" },
  { key: "fuel", label: "Bensin" },
  { key: "zap", label: "Listrik" },
  { key: "droplets", label: "Air" },
  { key: "wifi", label: "Internet" },
  { key: "graduation-cap", label: "Pendidikan" },
  { key: "heart-pulse", label: "Kesehatan" },
  { key: "users", label: "Arisan" },
  { key: "gift", label: "Hadiah" },
  { key: "hand-heart", label: "Sedekah" },
  { key: "credit-card", label: "Cicilan" },
  { key: "home", label: "Rumah" },
  { key: "shirt", label: "Pakaian" },
  { key: "clapperboard", label: "Hiburan" },
  { key: "briefcase", label: "Gaji" },
  { key: "store", label: "Usaha" },
  { key: "wallet", label: "Dompet" },
  { key: "sparkles", label: "Bonus" },
  { key: "heart-handshake", label: "Kiriman" },
  { key: "tag", label: "Label" },
  { key: "ellipsis", label: "Lainnya" },
];

export const AVAILABLE_COLORS: string[] = [
  "#15803D",
  "#0F766E",
  "#059669",
  "#0284C7",
  "#2563EB",
  "#4F46E5",
  "#7C3AED",
  "#9333EA",
  "#DB2777",
  "#E11D48",
  "#DC2626",
  "#EA580C",
  "#D97706",
  "#CA8A04",
  "#57534E",
];

export function getCategoryIcon(key: string): LucideIcon {
  return CATEGORY_ICON_MAP[key] ?? Tag;
}

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  switch (name) {
    case "shopping-basket":
      return <ShoppingBasket className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "fuel":
      return <Fuel className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "droplets":
      return <Droplets className={className} />;
    case "wifi":
      return <Wifi className={className} />;
    case "graduation-cap":
      return <GraduationCap className={className} />;
    case "heart-pulse":
      return <HeartPulse className={className} />;
    case "users":
      return <Users className={className} />;
    case "gift":
      return <Gift className={className} />;
    case "hand-heart":
      return <HandHeart className={className} />;
    case "credit-card":
      return <CreditCard className={className} />;
    case "home":
      return <Home className={className} />;
    case "shirt":
      return <Shirt className={className} />;
    case "clapperboard":
      return <Clapperboard className={className} />;
    case "ellipsis":
      return <Ellipsis className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "store":
      return <Store className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "heart-handshake":
      return <HeartHandshake className={className} />;
    default:
      return <Tag className={className} />;
  }
}

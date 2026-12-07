import {
  BookOpen,
  Briefcase,
  Car,
  Film,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  PiggyBank,
  Plane,
  Repeat,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICON_MAP = {
  wallet: Wallet,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  gift: Gift,
  "shopping-basket": ShoppingBasket,
  utensils: Utensils,
  car: Car,
  home: Home,
  zap: Zap,
  "heart-pulse": HeartPulse,
  film: Film,
  "shopping-bag": ShoppingBag,
  "book-open": BookOpen,
  plane: Plane,
  repeat: Repeat,
  tag: Tag,
  "piggy-bank": PiggyBank,
};

export default function CategoryIcon({ name = "tag", className = "h-4 w-4" }) {
  const Icon = ICON_MAP[name] || Tag;
  return <Icon className={className} aria-hidden="true" />;
}

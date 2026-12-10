import { Camera, Gamepad2, Headphones, Laptop, Monitor, Mouse, Package, Printer, Refrigerator, Smartphone, Tablet, Tv, Watch, type LucideIcon } from "lucide-react";

const RULES: [RegExp, LucideIcon][] = [
  [/компьютер|laptop|notebook|pc/i, Laptop],
  [/утас|phone/i, Smartphone],
  [/таблет|tablet/i, Tablet],
  [/дэлгэц|monitor/i, Monitor],
  [/телевиз|tv/i, Tv],
  [/хулгана|гар,|keyboard|mouse|дагалдах/i, Mouse],
  [/чихэвч|аудио|чанга|headphone|audio/i, Headphones],
  [/цаг|watch/i, Watch],
  [/камер|camera/i, Camera],
  [/тоглоом|game/i, Gamepad2],
  [/принтер|printer|оффис/i, Printer],
  [/гэр ахуй|хөргөгч|угаалга|appliance/i, Refrigerator],
];

/** Picks a line icon from the category name; categories carry no icon field. */
export function CategoryIcon({ name, className = "size-5" }: { name: string; className?: string }) {
  const Icon = RULES.find(([re]) => re.test(name))?.[1] ?? Package;
  return <Icon className={className} aria-hidden />;
}

import {
  Activity,
  BarChart3,
  Bot,
  CalendarCheck2,
  Compass,
  FileText,
  FlaskConical,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Radar,
  Settings,
  Sparkles,
  Split,
  TrendingUp,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type NavGroupKey = "WORKSPACE" | "GROWTH TOOLS" | "INTELLIGENCE" | "OPERATIONS";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: NavGroupKey;
}

export const NAV_GROUPS: NavGroupKey[] = [
  "WORKSPACE",
  "GROWTH TOOLS",
  "INTELLIGENCE",
  "OPERATIONS",
];

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard, group: "WORKSPACE" },
  { label: "Growth Analytics", href: "/analytics", icon: BarChart3, group: "WORKSPACE" },
  { label: "Acquisition", href: "/acquisition", icon: TrendingUp, group: "WORKSPACE" },
  { label: "Retention", href: "/retention", icon: Activity, group: "WORKSPACE" },
  { label: "Conversion Funnel", href: "/funnel", icon: GitBranch, group: "WORKSPACE" },

  { label: "AI Content Studio", href: "/content-studio", icon: Sparkles, group: "GROWTH TOOLS" },
  { label: "UPSC Assessment", href: "/assessment", icon: GraduationCap, group: "GROWTH TOOLS" },
  { label: "Study Plan Generator", href: "/study-plan", icon: CalendarCheck2, group: "GROWTH TOOLS" },
  { label: "Growth Experiments", href: "/experiments", icon: FlaskConical, group: "GROWTH TOOLS" },
  { label: "A/B Testing Lab", href: "/ab-testing", icon: Split, group: "GROWTH TOOLS" },

  { label: "Growth Copilot", href: "/copilot", icon: Bot, group: "INTELLIGENCE" },
  { label: "Competitor Intelligence", href: "/competitors", icon: Radar, group: "INTELLIGENCE" },
  { label: "Growth Strategy", href: "/strategy", icon: Compass, group: "INTELLIGENCE" },

  { label: "Automations", href: "/automations", icon: Workflow, group: "OPERATIONS" },
  { label: "Reports", href: "/reports", icon: FileText, group: "OPERATIONS" },
  { label: "Settings", href: "/settings", icon: Settings, group: "OPERATIONS" },
];

import {
  LayoutDashboard,
  Users,
  ShoppingCart,
  LayoutGrid,
  Package,
  Boxes,
  Settings2,
  MessageSquare,
  Star,
  Tag,
} from "lucide-react";

export const navItems = [
  { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Customers", to: "/admin/customer", icon: Users },
  {
    label: "Products",
    to: "/admin/products",
    icon: Package,
  },
  {
    label: "Orders",
    icon: ShoppingCart,
    to: "/admin/orders",
  },
  {
    label: "Reviews",
    icon: Star,
    to: "/admin/reviews",
  },
  {
    label: "Enquiries",
    icon: MessageSquare,
    to: "/admin/enquiries",
  },
  { label: "Inventory", to: "/admin/inventory", icon: Boxes },
  { label: "Coupons", to: "/admin/coupons", icon: Tag },

  {
    label: "CMS",
    icon: LayoutGrid,
    children: [
      { label: "Banners", to: "/admin/cms/banners" },
    ],
  },

  { label: "Profile", to: "/admin/profile", icon: Users },
  { label: "Settings", to: "/admin/settings", icon: Settings2 },
];

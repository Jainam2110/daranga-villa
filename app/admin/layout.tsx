import type { Metadata } from "next";
import { AdminThemeEnforcer } from "@/components/admin/admin-theme-enforcer";

export const metadata: Metadata = {
  title: "Admin Portal | Daranga Villas",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminThemeEnforcer>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            nav[aria-label="Mobile Bottom Navigation"],
            [aria-label="Mobile Bottom Navigation"],
            aside[aria-label="WhatsApp Contact"],
            [aria-label="WhatsApp Contact"] {
              display: none !important;
            }
          `,
        }}
      />
      {children}
    </AdminThemeEnforcer>
  );
}

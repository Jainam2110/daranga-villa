"use client";

import React, { useState } from "react";
import { AdminSidebar } from "./admin-sidebar";
import { AdminHeader } from "./admin-header";

interface AdminLayoutShellProps {
  children: React.ReactNode;
  adminName?: string;
  adminEmail?: string;
  pageTitle?: string;
}

export function AdminLayoutShell({
  children,
  adminName = "Admin",
  adminEmail = "admin@darangavilla.com",
  pageTitle,
}: AdminLayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div
      data-admin-portal="true"
      className="min-h-screen bg-[#F7F6F3] dark:bg-[#171717] text-[#202020] dark:text-[#FCFBF8] flex font-sans transition-colors duration-200"
    >
      {/* Ensure customer mobile bottom nav and WhatsApp widget are never rendered or visible on admin screens */}
      <style dangerouslySetInnerHTML={{
        __html: `
          nav[aria-label="Mobile Bottom Navigation"],
          [aria-label="Mobile Bottom Navigation"],
          aside[aria-label="WhatsApp Contact"],
          [aria-label="WhatsApp Contact"] {
            display: none !important;
          }
        `,
      }} />

      {/* Left Sidebar */}
      <AdminSidebar
        adminName={adminName}
        adminEmail={adminEmail}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Main Right Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <AdminHeader
          adminName={adminName}
          adminEmail={adminEmail}
          pageTitle={pageTitle}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-4 sm:space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}

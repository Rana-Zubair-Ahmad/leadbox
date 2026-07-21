"use client";

import { useState } from "react";
import { OrganizationPanel } from "@/components/settings/organization-panel";
import { RolesPanel } from "@/components/settings/roles-panel";
import { TeamsPanel } from "@/components/settings/teams-panel";
import { UsersPanel } from "@/components/settings/users-panel";
import { TemplatesPanel } from "@/components/settings/templates-panel";
import { AuditPanel } from "@/components/settings/audit-panel";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "organization", label: "Organization" },
  { id: "teams", label: "Teams" },
  { id: "users", label: "Users" },
  { id: "roles", label: "Roles" },
  { id: "templates", label: "Templates" },
  { id: "audit", label: "Audit" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/** Settings hub with organization, teams, users, roles, templates, and audit tabs. */
export function SettingsTabs() {
  const [active, setActive] = useState<TabId>("organization");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="mt-2 text-muted-foreground">
          Manage your organization, teams, templates, and audit trail.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-border">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            className={cn(
              "px-4 py-2 text-sm font-medium transition-colors",
              active === tab.id
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {active === "organization" && <OrganizationPanel />}
      {active === "teams" && <TeamsPanel />}
      {active === "users" && <UsersPanel />}
      {active === "roles" && <RolesPanel />}
      {active === "templates" && <TemplatesPanel />}
      {active === "audit" && <AuditPanel />}
    </div>
  );
}

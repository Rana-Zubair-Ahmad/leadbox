import { RolesPanel } from "@/components/settings/roles-panel";

/** Settings hub — roles & permissions panel added in Milestone 4. */
export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="mt-2 text-muted-foreground">
          Manage organization access. Full team settings arrive in Milestone 5.
        </p>
      </div>
      <RolesPanel />
    </div>
  );
}

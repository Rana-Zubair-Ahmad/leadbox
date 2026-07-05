"use client";

import { useEffect, useState } from "react";
import type { TeamSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { createTeam, deleteTeam, listTeams } from "@/lib/api/teams";
import { useAuthStore } from "@/stores/auth-store";

/** Teams list and create form — visible with teams:read. */
export function TeamsPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTeams = () => {
    if (!accessToken) return;
    listTeams(accessToken)
      .then(setTeams)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTeams();
  }, [accessToken]);

  const handleCreate = async () => {
    if (!accessToken || !name.trim()) return;
    setError(null);
    try {
      await createTeam(accessToken, { name: name.trim() });
      setName("");
      loadTeams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create team");
    }
  };

  const handleDelete = async (teamId: string) => {
    if (!accessToken) return;
    try {
      await deleteTeam(accessToken, teamId);
      loadTeams();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete team");
    }
  };

  return (
    <CanAccess permission="teams:read">
      <section className="rounded-lg border border-border bg-card p-6">
        <h3 className="text-lg font-semibold">Teams</h3>
        <p className="mt-1 text-sm text-muted-foreground">Organize users into teams</p>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Loading teams…</p>}
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

        <CanAccess permission="teams:write">
          <div className="mt-4 flex gap-2">
            <div className="flex-1 space-y-2">
              <Label htmlFor="team-name">New team name</Label>
              <Input
                id="team-name"
                value={name}
                placeholder="Sales Team"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={handleCreate}>Create</Button>
            </div>
          </div>
        </CanAccess>

        {!loading && (
          <ul className="mt-4 divide-y divide-border rounded-md border border-border">
            {teams.length === 0 && (
              <li className="px-4 py-3 text-sm text-muted-foreground">No teams yet</li>
            )}
            {teams.map((team) => (
              <li key={team.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">{team.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {team.memberCount} member{team.memberCount !== 1 ? "s" : ""}
                  </p>
                </div>
                <CanAccess permission="teams:write">
                  <Button variant="outline" size="sm" onClick={() => handleDelete(team.id)}>
                    Delete
                  </Button>
                </CanAccess>
              </li>
            ))}
          </ul>
        )}
      </section>
    </CanAccess>
  );
}

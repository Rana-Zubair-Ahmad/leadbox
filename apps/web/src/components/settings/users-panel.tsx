"use client";

import { useEffect, useState } from "react";
import type { RoleSummary, UserSummary } from "@leadbox/shared";
import { CanAccess } from "@/components/auth/can-access";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { listRoles } from "@/lib/api/roles";
import { deactivateUser, inviteUser, listUsers } from "@/lib/api/users";
import { useAuthStore } from "@/stores/auth-store";

/** Users list and invite form — visible with users:read. */
export function UsersPanel() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const currentUserId = useAuthStore((s) => s.user?.id);
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [invite, setInvite] = useState({ email: "", firstName: "", lastName: "", roleId: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = () => {
    if (!accessToken) return;
    Promise.all([listUsers(accessToken), listRoles(accessToken)])
      .then(([userList, roleList]) => {
        setUsers(userList);
        setRoles(roleList);
        if (!invite.roleId && roleList.length > 0) {
          const memberRole = roleList.find((r) => r.slug === "member") ?? roleList[0];
          setInvite((prev) => ({ ...prev, roleId: memberRole.id }));
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [accessToken]);

  const handleInvite = async () => {
    if (!accessToken) return;
    setError(null);
    setMessage(null);
    try {
      const result = await inviteUser(accessToken, invite);
      setMessage(result.message);
      setInvite({ email: "", firstName: "", lastName: "", roleId: invite.roleId });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite failed");
    }
  };

  const handleDeactivate = async (userId: string) => {
    if (!accessToken) return;
    try {
      await deactivateUser(accessToken, userId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to deactivate user");
    }
  };

  return (
    <CanAccess permission="users:read">
      <section className="rounded-lg border border-border bg-card p-6">
        <h3 className="text-lg font-semibold">Users</h3>
        <p className="mt-1 text-sm text-muted-foreground">Manage team members and invitations</p>

        {loading && <p className="mt-4 text-sm text-muted-foreground">Loading users…</p>}
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
        {message && <p className="mt-4 text-sm text-emerald-600">{message}</p>}

        <CanAccess permission="users:write">
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                value={invite.email}
                onChange={(e) => setInvite({ ...invite, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={invite.roleId}
                onChange={(e) => setInvite({ ...invite, roleId: e.target.value })}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>First name</Label>
              <Input
                value={invite.firstName}
                onChange={(e) => setInvite({ ...invite, firstName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Last name</Label>
              <Input
                value={invite.lastName}
                onChange={(e) => setInvite({ ...invite, lastName: e.target.value })}
              />
            </div>
          </div>
          <Button className="mt-3" onClick={handleInvite}>
            Send invitation
          </Button>
        </CanAccess>

        {!loading && (
          <ul className="mt-4 divide-y divide-border rounded-md border border-border">
            {users.map((user) => (
              <li key={user.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {user.email} · {user.roleName ?? "—"} · {user.status}
                  </p>
                </div>
                <CanAccess permission="users:write">
                  {user.id !== currentUserId && user.status !== "deactivated" && (
                    <Button variant="outline" size="sm" onClick={() => handleDeactivate(user.id)}>
                      Deactivate
                    </Button>
                  )}
                </CanAccess>
              </li>
            ))}
          </ul>
        )}
      </section>
    </CanAccess>
  );
}

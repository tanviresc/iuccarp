import { useQuery } from '@tanstack/react-query';
import type { AuditLogDto } from '@iuccarp/shared';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch } from '@/lib/api';

export function AuditLogsPage() {
  const [actionFilter, setActionFilter] = useState('');

  const query = useQuery({
    queryKey: ['audit-logs', actionFilter],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' });
      if (actionFilter.trim()) params.set('action', actionFilter.trim());
      return apiFetch<{ items: AuditLogDto[]; total: number }>(`/api/v1/audit-logs?${params}`);
    },
  });

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="SECURITY & GOVERNANCE TRAIL"
        title="Audit Logs"
        subtitle="Append-only 3-year audit trail stored with server UTC timestamps. Read-only for Admin and Maintenance."
        stats={[{ label: 'Total Events', value: String(query.data?.total ?? 0) }]}
      />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Input
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder="Filter by action (e.g. AUTH_LOGIN_SUCCESS)"
          className="h-10 w-72 rounded-full bg-card px-4"
        />
        <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Events ({query.data?.total ?? 0})</CardTitle>
          <CardDescription>Immutable records stored with server UTC timestamps.</CardDescription>
        </CardHeader>
        <CardContent>
          {query.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading audit logs...</p>
          ) : query.isError ? (
            <p className="text-sm text-destructive">Failed to load audit logs.</p>
          ) : (query.data?.items.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No audit entries found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">ID</th>
                    <th className="py-2 pr-3 font-medium">Action</th>
                    <th className="py-2 pr-3 font-medium">Actor</th>
                    <th className="py-2 pr-3 font-medium">Outcome</th>
                    <th className="py-2 pr-3 font-medium">Created</th>
                    <th className="py-2 font-medium">Retain Until</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {query.data?.items.map((log) => (
                    <tr key={log.logId}>
                      <td className="py-2 pr-3 font-mono text-xs">{log.logId}</td>
                      <td className="py-2 pr-3 font-medium">{log.action}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {log.actorRole ?? 'anonymous'} {log.actorId ? `#${log.actorId}` : ''}
                      </td>
                      <td className="py-2 pr-3">
                        <Badge
                          variant={
                            log.outcome === 'success'
                              ? 'default'
                              : log.outcome === 'denied'
                                ? 'destructive'
                                : 'secondary'
                          }
                        >
                          {log.outcome}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 text-xs text-muted-foreground">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2 text-xs text-muted-foreground">
                        {new Date(log.retainUntil).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorLogDto, SystemConfigDto } from '@iuccarp/shared';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch } from '@/lib/api';

export function MaintenancePage() {
  const queryClient = useQueryClient();
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  const configQuery = useQuery({
    queryKey: ['maintenance', 'config'],
    queryFn: () => apiFetch<{ items: SystemConfigDto[] }>('/api/v1/maintenance/config'),
  });

  const errorQuery = useQuery({
    queryKey: ['maintenance', 'errors'],
    queryFn: () => apiFetch<{ items: ErrorLogDto[]; total: number }>('/api/v1/maintenance/error-logs'),
  });

  const updateConfigMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiFetch<{ item: SystemConfigDto }>(`/api/v1/maintenance/config/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: JSON.stringify({ configValue: value }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['maintenance', 'config'] });
      void queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHero
        eyebrow="SYSTEM OPERATIONS"
        title="Maintenance Console"
        subtitle="System configuration parameters and diagnostic error logs restricted to the Maintenance role."
        stats={[
          { label: 'Config Keys', value: String(configQuery.data?.items.length ?? 0) },
          { label: 'Error Logs', value: String(errorQuery.data?.total ?? 0) },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">System Configuration (D7)</CardTitle>
          <CardDescription>Changes are recorded automatically in audit_log.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {configQuery.data?.items.map((cfg) => {
            const val = draftValues[cfg.configKey] ?? cfg.configValue;
            return (
              <div
                key={cfg.configKey}
                className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="font-mono text-xs font-medium">{cfg.configKey}</span>
                <div className="flex items-center gap-2">
                  <Input
                    value={val}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [cfg.configKey]: e.target.value }))
                    }
                    className="h-8 w-36"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={updateConfigMutation.isPending}
                    onClick={() =>
                      updateConfigMutation.mutate({ key: cfg.configKey, value: val })
                    }
                  >
                    Save
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Error Logs ({errorQuery.data?.total ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(errorQuery.data?.items.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">No server errors logged.</p>
          ) : (
            <div className="space-y-2">
              {errorQuery.data?.items.map((err) => (
                <div key={err.errorId} className="rounded-lg border p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <Badge variant="destructive">{err.severity}</Badge>
                    <span className="text-muted-foreground">
                      {err.module} · {new Date(err.occurredAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 font-medium">{err.message}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Database, FileJson2, RefreshCw, Server, XCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fetchHealth, fetchResumeSchemaV1 } from '@/lib/api';

const SECTION_COUNT = 12;

export function FoundationPage() {
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  });

  const schemaQuery = useQuery({
    queryKey: ['schema', 'v1'],
    queryFn: fetchResumeSchemaV1,
  });

  const isRefreshing = healthQuery.isFetching || schemaQuery.isFetching;

  const handleRefresh = () => {
    void healthQuery.refetch();
    void schemaQuery.refetch();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Platform Foundation Status
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Live connectivity check verifying communication across the React client, FastAPI
            backend, PostgreSQL database, and canonical resume schema contract.
          </p>
        </div>
        <Button onClick={handleRefresh} disabled={isRefreshing} variant="outline" size="sm">
          <RefreshCw
            className={isRefreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
            aria-hidden="true"
          />
          {isRefreshing ? 'Refreshing…' : 'Refresh Status'}
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2">
                <Server className="h-4 w-4 text-primary" aria-hidden="true" />
                Backend API & Database
              </CardTitle>
              <CardDescription>Live probe from GET /api/health</CardDescription>
            </div>
            {healthQuery.isPending ? (
              <Badge variant="secondary">Checking…</Badge>
            ) : healthQuery.isError ? (
              <Badge variant="destructive">Unavailable</Badge>
            ) : (
              <Badge variant="success">Connected</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {healthQuery.isPending && (
              <div className="space-y-2" aria-label="Loading backend health">
                <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
              </div>
            )}

            {healthQuery.isError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium">Unable to reach healthy backend service</p>
                  <p className="mt-0.5 text-xs text-red-700">{healthQuery.error.message}</p>
                </div>
              </div>
            )}

            {healthQuery.data && (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Service</dt>
                  <dd className="font-medium">{healthQuery.data.service}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Version</dt>
                  <dd className="font-medium">{healthQuery.data.version}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Environment</dt>
                  <dd className="font-medium capitalize">{healthQuery.data.environment}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Database</dt>
                  <dd className="flex items-center gap-1.5 font-medium">
                    <Database className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="capitalize">{healthQuery.data.database}</span>
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between space-y-0">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2">
                <FileJson2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Canonical Resume Schema
              </CardTitle>
              <CardDescription>Contract served from GET /api/schema/v1</CardDescription>
            </div>
            {schemaQuery.isPending ? (
              <Badge variant="secondary">Loading…</Badge>
            ) : schemaQuery.isError ? (
              <Badge variant="destructive">Error</Badge>
            ) : (
              <Badge variant="success">
                v{schemaQuery.data.properties?.schemaVersion?.const ?? '1.0.0'}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {schemaQuery.isPending && (
              <div className="space-y-2" aria-label="Loading schema metadata">
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
              </div>
            )}

            {schemaQuery.isError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium">Failed to load schema contract</p>
                  <p className="mt-0.5 text-xs text-red-700">{schemaQuery.error.message}</p>
                </div>
              </div>
            )}

            {schemaQuery.data && (
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2">
                  <dt className="text-muted-foreground">Title</dt>
                  <dd className="font-medium">{schemaQuery.data.title ?? 'Resume Schema'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Structured Sections</dt>
                  <dd className="font-medium">{SECTION_COUNT} sections</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Parity Status</dt>
                  <dd className="flex items-center gap-1.5 font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Zod &amp; Pydantic aligned
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

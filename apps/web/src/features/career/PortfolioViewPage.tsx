import { useQuery } from '@tanstack/react-query';
import type { PortfolioDto } from '@iuccarp/shared';
import { ExternalLink, FileText, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHero } from '@/components/ui/PageHero';
import { apiFetch, ApiError } from '@/lib/api';

export function PortfolioViewPage() {
  const { studentId } = useParams<{ studentId: string }>();

  const portfolioQuery = useQuery({
    queryKey: ['career', 'portfolio', studentId],
    queryFn: () =>
      apiFetch<{ portfolio: PortfolioDto }>(`/api/v1/career/portfolios/${studentId}`),
    enabled: Boolean(studentId),
    retry: false,
  });

  if (portfolioQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading student portfolio...</p>;
  }

  if (portfolioQuery.isError) {
    const err = portfolioQuery.error;
    const message =
      err instanceof ApiError
        ? err.message
        : 'Unable to open this portfolio.';
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            Portfolio Access Restricted
          </CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" size="sm">
            <Link to="/app">Back to Home</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const portfolio = portfolioQuery.data?.portfolio;
  if (!portfolio) return null;

  return (
    <div className="space-y-6">
      <PageHero
        area="career"
        eyebrow="STUDENT PORTFOLIO"
        title={portfolio.studentName}
        subtitle={`${portfolio.universityId ? `ID: ${portfolio.universityId} · ` : ''}${
          portfolio.departmentName ?? 'East West University'
        }${portfolio.admissionTerm ? ` · ${portfolio.admissionTerm}` : ''}`}
        stats={[
          { label: 'Visibility', value: portfolio.visibility.replace('_', ' ') },
          { label: 'Skills', value: String(portfolio.skills.length) },
          { label: 'Portfolio Items', value: String(portfolio.items.length) },
        ]}
        actions={
          portfolio.hasCv ? (
            <Button asChild className="rounded-full bg-white text-[#000055] hover:bg-indigo-50">
              <a
                href={`/api/v1/career/portfolios/${portfolio.studentId}/cv`}
                target="_blank"
                rel="noreferrer"
              >
                <FileText className="mr-1.5 h-4 w-4" />
                Download CV (PDF)
              </a>
            </Button>
          ) : undefined
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>{portfolio.headline ?? 'Student Portfolio'}</CardTitle>
          {portfolio.summary && <CardDescription>{portfolio.summary}</CardDescription>}
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {portfolio.skills.map((s) => (
              <Badge key={s.skillId} variant="secondary">
                {s.name}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {portfolio.items.map((item) => (
          <Card key={item.itemId}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{item.title}</CardTitle>
                <Badge variant="outline">{item.itemType}</Badge>
              </div>
              {item.organization && (
                <CardDescription>
                  {item.organization}
                  {item.startDate ? ` (${item.startDate} — ${item.endDate ?? 'Present'})` : ''}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {item.description && <p>{item.description}</p>}
              {item.linkUrl && (
                <a
                  href={item.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary underline"
                >
                  Open Link
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

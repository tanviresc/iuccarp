import {
  Archive,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Microscope,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Footer } from '@/components/layout/Footer';
import { PublicHeader } from '@/components/layout/PublicHeader';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const MODULE_ICONS: Record<string, typeof Archive> = {
  capstoneArchive: Archive,
  ideaBoard: Lightbulb,
  jobs: Briefcase,
  alumniDirectory: Users,
  meetup: Calendar,
  facultyExpertise: Microscope,
  researchOpenings: FlaskConical,
};

export function HomePage() {
  const { t } = useTranslation('home');
  const modules = t('modules', { returnObjects: true }) as Array<{
    key: string;
    title: string;
    desc: string;
  }>;
  const stories = t('stories', { returnObjects: true }) as Array<{
    name: string;
    batch: string;
    role: string;
    quote: string;
  }>;
  const verificationSteps = t('verificationSteps', { returnObjects: true }) as Array<{
    step: string;
    title: string;
    desc: string;
  }>;
  const faqs = t('faqs', { returnObjects: true }) as Array<{ q: string; a: string }>;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b bg-gradient-to-b from-primary/5 via-background to-background">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <Badge variant="secondary" className="px-3 py-1 text-xs">
                {t('heroBadge')}
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">{t('heroTitle')}</h1>
              <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
                {t('heroSubtitle')}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link to="/login">
                    {t('ctaLogin')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/signup">{t('ctaSignUp')}</Link>
                </Button>
              </div>
            </div>

            {/* Dashboard preview card */}
            <div className="lg:col-span-5">
              <Card className="border-primary/20 shadow-lg">
                <CardHeader className="border-b bg-muted/40">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{t('previewTitle')}</CardTitle>
                    <ShieldCheck className="h-5 w-5 text-primary" />
                  </div>
                  <CardDescription>{t('previewCaption')}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pt-5">
                  {[
                    { label: 'Capstone Proposals', status: 'Under Review', count: '15+ Archived' },
                    { label: 'Verified Career Jobs', status: 'Admin Approved', count: 'Active' },
                    { label: 'Annual Meetup Slots', status: 'Row-Locked', count: '1-on-1' },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between rounded-lg border bg-background px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium">{row.label}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{row.status}</Badge>
                        <span className="text-xs text-muted-foreground">{row.count}</span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* 7 Core Module Cards */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="mb-8 max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('modulesTitle')}</h2>
            <p className="text-muted-foreground">{t('modulesSubtitle')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((mod) => {
              const Icon = MODULE_ICONS[mod.key] ?? Archive;
              return (
                <Card key={mod.key} className="transition-shadow hover:shadow-md">
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{mod.title}</CardTitle>
                    <CardDescription>{mod.desc}</CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Where Are They Now */}
        <section className="border-y bg-muted/30">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
            <div className="mb-8 max-w-2xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('storiesTitle')}</h2>
              <p className="text-muted-foreground">{t('storiesSubtitle')}</p>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {stories.map((story) => (
                <Card key={story.name}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{story.name}</CardTitle>
                      <Badge variant="secondary">{story.batch}</Badge>
                    </div>
                    <CardDescription>{story.role}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">“{story.quote}”</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How Verification Works */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 className="mb-8 text-2xl font-bold tracking-tight sm:text-3xl">
            {t('verificationTitle')}
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {verificationSteps.map((step) => (
              <Card key={step.step}>
                <CardHeader>
                  <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{step.step}</span>
                  </div>
                  <CardTitle className="text-lg">{step.title}</CardTitle>
                  <CardDescription>{step.desc}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t bg-muted/20">
          <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
            <h2 className="mb-6 text-2xl font-bold tracking-tight">{t('faqTitle')}</h2>
            <Accordion type="single" collapsible className="w-full rounded-xl border bg-card px-5">
              {faqs.map((item, idx) => (
                <AccordionItem key={item.q} value={`faq-${idx}`} className="last:border-b-0">
                  <AccordionTrigger>{item.q}</AccordionTrigger>
                  <AccordionContent>{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

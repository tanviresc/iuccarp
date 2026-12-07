import { useTranslation } from 'react-i18next';

export function Footer() {
  const { t } = useTranslation('home');
  return (
    <footer className="border-t bg-card/50">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-center text-sm text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
        <p>{t('footerNote')}</p>
        <p className="text-xs">CSE-347 · Summer 2026</p>
      </div>
    </footer>
  );
}

import { GraduationCap, Languages, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { useTheme } from '@/lib/theme';

export function PublicHeader() {
  const { t, i18n } = useTranslation('common');
  const { theme, toggleTheme } = useTheme();
  const { data, changeLanguage } = useAuth();
  const isBangla = i18n.language.startsWith('bn');

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight">{t('brand')}</span>
            <span className="hidden text-[11px] font-normal text-muted-foreground sm:block">
              {t('university')}
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void changeLanguage(isBangla ? 'en' : 'bn')}
            aria-label="Toggle language"
          >
            <Languages className="h-4 w-4" />
            <span>{isBangla ? t('languageEn') : t('languageBn')}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('themeLight') : t('themeDark')}
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {data?.user ? (
            <Button asChild size="sm">
              <Link to="/app">{t('goToPortal')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="outline" size="sm">
                <Link to="/signup">{t('signUp')}</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/login">{t('login')}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

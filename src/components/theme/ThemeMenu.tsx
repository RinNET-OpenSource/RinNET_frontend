import { CircleHalf, Stars, Sun } from 'react-bootstrap-icons';
import { useTranslation } from 'react-i18next';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { THEME_FAMILIES } from '@/lib/theme-catalog';
import { setTheme, useTheme, type ColorTheme } from '@/lib/theme';

const colorThemes: ColorTheme[] = ['auto', 'light', 'dark'];

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function ThemeMenu() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { family, colorTheme } = theme;
  const isBa = family === 'ba';
  const icon =
    colorTheme === 'auto' ? <CircleHalf /> : colorTheme === 'light' ? <Sun /> : <Stars />;
  const itemClassName = (selected: boolean) =>
    'theme-menu-item' + (selected ? ' theme-menu-item--active' : '');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="theme-menu-trigger dropdown-toggle d-flex align-items-center cursor-pointer"
          aria-label={t('App.Footer.Theme')}
        >
          {icon}
          <span className="ms-1">
            {t(isBa ? 'App.Footer.BlueArchive' : `App.Footer.${titleCase(colorTheme)}`)}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={isBa ? 'end' : 'start'}
        sideOffset={4}
        className="theme-menu-content"
      >
        <DropdownMenuLabel className="theme-menu-label p-[0]">
          {t('App.Footer.ThemeFamily')}
        </DropdownMenuLabel>
        {THEME_FAMILIES.map((item) => (
          <DropdownMenuItem
            key={item.id}
            className={itemClassName(theme.family === item.id)}
            aria-current={theme.family === item.id ? 'true' : undefined}
            onSelect={() => setTheme({ family: item.id })}
          >
            {t(item.labelKey)}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="theme-menu-label p-[0]">
          {t('App.Footer.ColorTheme')}
        </DropdownMenuLabel>
        {colorThemes.map((item) => (
          <DropdownMenuItem
            key={item}
            className={itemClassName(colorTheme === item)}
            aria-current={colorTheme === item ? 'true' : undefined}
            onSelect={() => setTheme({ colorTheme: item })}
          >
            {t(`App.Footer.${titleCase(item)}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

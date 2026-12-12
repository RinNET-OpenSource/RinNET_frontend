import { Contrast, MoonStar, Sun } from 'lucide-react';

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
  const { family, colorTheme } = useTheme();
  const icon =
    colorTheme === 'auto' ? <Contrast size="1em" /> : colorTheme === 'light' ? <Sun size="1em" /> : <MoonStar size="1em" />;
  const itemClassName = (selected: boolean) =>
    'theme-menu-item' + (selected ? ' theme-menu-item--active' : '');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="theme-menu-trigger menu-caret flex items-center cursor-pointer"
          aria-label={t('App.Footer.Theme')}
        >
          {icon}
          <span className="ms-1">{t(`App.Footer.${titleCase(colorTheme)}`)}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={4}
        className="theme-menu-content"
      >
        <DropdownMenuLabel className="theme-menu-label p-[0]">
          {t('App.Footer.ThemeFamily')}
        </DropdownMenuLabel>
        {THEME_FAMILIES.map((item) => (
          <DropdownMenuItem
            key={item.id}
            className={itemClassName(family === item.id)}
            aria-current={family === item.id ? 'true' : undefined}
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

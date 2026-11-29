import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {

  private readonly THEME_KEY = 'theme';
  isDark = signal<boolean>(false);

  constructor() {
    const saved = localStorage.getItem(this.THEME_KEY);
    const dark = saved === 'dark';
    this.isDark.set(dark);
    this.applyTheme(dark);
  }

  toggle(): void {
    const dark = !this.isDark();
    this.isDark.set(dark);
    this.applyTheme(dark);
    localStorage.setItem(this.THEME_KEY, dark ? 'dark' : 'light');
  }

  private applyTheme(dark: boolean): void {
    if (dark) {
      document.documentElement.classList.add('dark-mode');
    } else {
      document.documentElement.classList.remove('dark-mode');
    }
  }
}

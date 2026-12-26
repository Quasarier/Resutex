import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ThemeToggleSlider } from '@/components/ui/ThemeToggleSlider';
import { THEME_STORAGE_KEY, applyThemeToDocument, useUiStore } from '@/stores/uiStore';

describe('ThemeToggleSlider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    applyThemeToDocument('dark');
    useUiStore.setState({ theme: 'dark' });
  });

  it('defaults to dark mode and toggles cleanly between dark and light with persistence', () => {
    render(<ThemeToggleSlider />);

    const toggle = screen.getByRole('switch', { name: /toggle dark mode/i });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');

    // Switch to light mode
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    // Switch back to dark mode
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});

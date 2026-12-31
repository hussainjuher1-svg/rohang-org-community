'use client';

import { useEffect } from 'react';

/**
 * Replaces native OS `<select>` popups with the editorial `.v9menu` floating
 * listbox across the entire workspace and public/partner portals while keeping
 * React controlled `<select>` state synchronized via the native value setter.
 */
export function EditorialSelectEnhancer() {
  useEffect(() => {
    let menu: HTMLDivElement | null = null;
    let activeSelect: HTMLSelectElement | null = null;

    const shut = () => {
      if (menu) {
        menu.remove();
        menu = null;
      }
      activeSelect = null;
    };

    const commitValue = (select: HTMLSelectElement, nextValue: string) => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value',
      )?.set;
      if (setter) {
        setter.call(select, nextValue);
      } else {
        select.value = nextValue;
      }
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const show = (select: HTMLSelectElement) => {
      shut();
      activeSelect = select;
      const rect = select.getBoundingClientRect();
      const nextMenu = document.createElement('div');
      nextMenu.className = 'v9menu';
      nextMenu.setAttribute('role', 'listbox');
      if (select.getAttribute('aria-label')) {
        nextMenu.setAttribute('aria-label', select.getAttribute('aria-label')!);
      }

      Array.from(select.options).forEach((option) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.setAttribute('role', 'option');
        btn.textContent = option.text;
        btn.setAttribute('aria-selected', String(option.selected));
        if (option.disabled) {
          btn.disabled = true;
        }
        btn.onclick = (ev) => {
          ev.stopPropagation();
          const targetSelect = activeSelect;
          shut();
          if (targetSelect) {
            commitValue(targetSelect, option.value);
            if (targetSelect.isConnected) {
              targetSelect.focus();
            }
          }
        };
        nextMenu.appendChild(btn);
      });

      const host = select.closest('dialog') || document.body;
      host.appendChild(nextMenu);
      menu = nextMenu;

      const height = nextMenu.offsetHeight;
      const openUpward =
        rect.bottom + height + 8 > window.innerHeight && rect.top > height;
      const left = Math.min(
        Math.max(8, rect.left),
        Math.max(8, window.innerWidth - Math.max(rect.width, 200) - 8),
      );

      Object.assign(nextMenu.style, {
        left: `${left}px`,
        top: `${openUpward ? rect.top - height - 6 : rect.bottom + 6}px`,
        minWidth: `${Math.max(rect.width, 200)}px`,
        maxHeight: '60vh',
      });

      const initialFocus =
        (nextMenu.querySelector('[aria-selected="true"]') as HTMLElement | null) ||
        (nextMenu.firstElementChild as HTMLElement | null);
      initialFocus?.focus({ preventScroll: true });
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const select = target?.closest?.(
        'select:not([multiple])',
      ) as HTMLSelectElement | null;
      if (select && !select.disabled) {
        e.preventDefault();
        if (menu && activeSelect === select) {
          shut();
        } else {
          show(select);
        }
      } else if (menu && (!target || !menu.contains(target))) {
        shut();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.matches?.('select:not([multiple])') &&
        ['Enter', ' ', 'ArrowDown'].includes(e.key)
      ) {
        const select = target as HTMLSelectElement;
        if (!select.disabled) {
          e.preventDefault();
          show(select);
        }
        return;
      }

      if (!menu) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        const prev = activeSelect;
        shut();
        prev?.focus();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const items = Array.from(menu.querySelectorAll('button:not(:disabled)'));
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement as Element);
        const nextIdx =
          (idx + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length;
        (items[nextIdx] as HTMLElement | undefined)?.focus();
      } else if (e.key === 'Tab') {
        shut();
      }
    };

    const onScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (menu && (!target || !menu.contains(target))) {
        shut();
      }
    };

    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', shut);

    return () => {
      shut();
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', shut);
    };
  }, []);

  return null;
}

import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

const chip = (tipo: string) => ({
  background: `var(--sv-chip-${tipo}-bg)`,
  color: `var(--sv-chip-${tipo}-fg)`,
});

/** Aura con los tokens del diseño (src/styles.scss). Solo tema claro: `color-scheme: light` fija light-dark(). */
export const PresetSisVentas = definePreset(Aura, {
  semantic: {
    focusRing: { width: '2px', style: 'solid', color: 'var(--sv-primary)', offset: '2px' },
    primary: {
      50: '#e3eff2',
      100: '#c9dfe5',
      200: '#9dc3cd',
      300: '#6ba2b0',
      400: '#3a7e8f',
      500: '#0e5a6b',
      600: '#0b4c5b',
      700: '#0e4a5a',
      800: '#083c48',
      900: '#10262c',
      950: '#0a191d',
      color: 'var(--sv-primary)',
      contrastColor: '#ffffff',
      hoverColor: 'var(--sv-primary-hover)',
      activeColor: 'var(--sv-primary-hover)',
    },
    surface: {
      0: '#ffffff',
      50: '#fafbfa',
      100: '#f4f5f3',
      200: '#e1e4e0',
      300: '#c9cec9',
      400: '#858c86',
      500: '#5a6168',
      600: '#3d444b',
      700: '#23282c',
      800: '#15191c',
      900: '#10262c',
      950: '#0a191d',
    },
    text: {
      color: 'var(--sv-texto)',
      hoverColor: 'var(--sv-texto)',
      mutedColor: 'var(--sv-texto-3)',
      hoverMutedColor: 'var(--sv-texto-2)',
    },
    formField: {
      // 44 px de alto, como el diseño
      fontSize: '15px',
      paddingX: '14px',
      paddingY: '9.75px',
      borderRadius: 'var(--sv-radius-control)',
      borderColor: 'var(--sv-border-campo)',
      hoverBorderColor: 'var(--sv-texto-3)',
      invalidBorderColor: 'var(--sv-peligro)',
      color: 'var(--sv-texto)',
      placeholderColor: 'var(--sv-texto-3)',
      invalidPlaceholderColor: 'var(--sv-texto-3)',
      shadow: 'none',
      focusRing: { width: '2px', style: 'solid', color: 'var(--sv-primary)', offset: '-1px' },
    },
    overlay: {
      modal: { borderRadius: 'var(--sv-radius)', padding: '24px', color: 'var(--sv-texto)' },
    },
  },
  components: {
    button: {
      root: {
        fontSize: '14px',
        paddingX: '20px',
        paddingY: '10.5px',
        label: { fontWeight: '600' },
        secondary: {
          background: 'var(--sv-surface)',
          hoverBackground: 'var(--sv-bg)',
          activeBackground: 'var(--sv-border-suave)',
          borderColor: 'var(--sv-border-boton)',
          hoverBorderColor: 'var(--sv-border-campo)',
          activeBorderColor: 'var(--sv-border-campo)',
          color: 'var(--sv-texto)',
          hoverColor: 'var(--sv-texto)',
          activeColor: 'var(--sv-texto)',
        },
        danger: {
          background: 'var(--sv-peligro)',
          hoverBackground: '#7f1d1d',
          activeBackground: '#7f1d1d',
          borderColor: 'var(--sv-peligro)',
          hoverBorderColor: '#7f1d1d',
          activeBorderColor: '#7f1d1d',
        },
      },
    },
    dialog: { title: { fontSize: '20px' } },
    tag: {
      root: {
        fontSize: '12px',
        fontWeight: '600',
        padding: '4px 10px',
        borderRadius: '999px',
      },
      success: chip('ok'),
      warn: chip('advertencia'),
      danger: chip('error'),
      contrast: chip('descuento'),
      info: chip('proceso'),
      secondary: chip('neutro'),
    },
  },
});

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: Size;
  icon?: IconName;
  /** Shows a spinner and marks the button busy while keeping its label. */
  loading?: boolean;
  block?: boolean;
  children?: ReactNode;
}

function classes(variant: ButtonVariant, size: Size, extra: string) {
  return `ax-button ax-button--${variant} ax-button--${size} ${extra}`.trim();
}

/** Astryx Button: primary, secondary (neutral fill), ghost and destructive. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading = false, block = false, type = 'button', className = '', children, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={classes(variant, size, `${block ? 'ax-button--block' : ''} ${className}`)} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="ax-spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children !== undefined && <span>{children}</span>}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Accessible name; icon-only buttons always need one. */
  label: string;
  variant?: ButtonVariant;
  size?: Size;
}

/** Astryx IconButton: a square, icon-only Button. Ghost by default. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'ghost', size = 'md', type = 'button', className = '', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={classes(variant, size, `ax-button--icon ${className}`)} aria-label={label} title={rest.title ?? label} {...rest}>
      <Icon name={icon} />
    </button>
  );
});

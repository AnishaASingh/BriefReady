export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  icon: Icon,
  iconRight: IconRight,
  disabled = false,
  className = '',
  ...props
}) {
  const variants = {
    primary:
      'bg-[var(--brand-primary)] text-white hover:bg-[var(--brand-primary-hover)] border border-transparent shadow-xs disabled:opacity-50',
    secondary:
      'bg-[var(--bg-surface)] br-text-primary border br-border hover:bg-[var(--bg-hover)] disabled:opacity-50',
    ghost:
      'bg-transparent br-text-secondary border border-transparent hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50',
    danger:
      'bg-[#B42318] text-white hover:bg-[#912018] border border-transparent shadow-xs disabled:opacity-50',
    subtle:
      'bg-[var(--brand-soft)] text-[var(--brand-text)] border border-[var(--brand-soft-border)] hover:opacity-90 disabled:opacity-50',
    success:
      'bg-[#067647] text-white hover:bg-[#085D3A] border border-transparent shadow-xs disabled:opacity-50',
  };

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-lg font-medium',
    md: 'px-3.5 py-2 text-[13px] gap-2 rounded-lg font-medium',
    lg: 'px-4.5 py-2.5 text-[13px] gap-2 rounded-lg font-semibold',
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center transition-all duration-150 ease-out active:scale-[0.985] cursor-pointer disabled:cursor-not-allowed disabled:active:scale-100 br-focus whitespace-nowrap ${
        variants[variant] || variants.primary
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {Icon && <Icon className={size === 'sm' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} strokeWidth={1.9} />}
      {children}
      {IconRight && <IconRight className={size === 'sm' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} strokeWidth={1.9} />}
    </button>
  );
}

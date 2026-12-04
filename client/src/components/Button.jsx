const Button = ({
  children,
  variant = "primary",
  className = "",
  type = "button",
  loading = false,
  disabled = false,
  ...props
}) => (
  <button
    className={`button button--${variant} ${className}`.trim()}
    type={type}
    disabled={disabled || loading}
    {...props}
  >
    {loading && <span className="button__spinner" aria-hidden="true" />}
    {children}
  </button>
);

export default Button;

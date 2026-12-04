const FormInput = ({
  id,
  label,
  error,
  as = "input",
  className = "",
  ...props
}) => {
  const Control = as;
  return (
    <div className={`form-field ${className}`.trim()}>
      <label className="form-field__label" htmlFor={id}>{label}</label>
      <Control
        className={`form-field__control${error ? " form-field__control--error" : ""}`}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && <span className="form-field__error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
};

export default FormInput;

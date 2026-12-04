const StatPanel = ({ title, children, className = "" }) => (
  <section className={`box panel ${className}`}>
    <h3 className="panel-title">{title}</h3>
    {children}
  </section>
);

export default StatPanel;
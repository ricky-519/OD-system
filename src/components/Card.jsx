export default function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`ui-card ${className}`.trim()}>
      {(title || subtitle || action) && (
        <header className="ui-card-header">
          <div>
            {title ? <h3>{title}</h3> : null}
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          {action ? <div>{action}</div> : null}
        </header>
      )}
      <div className="ui-card-content">{children}</div>
    </section>
  );
}

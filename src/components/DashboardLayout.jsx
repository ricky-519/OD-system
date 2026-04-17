export default function DashboardLayout({ title, subtitle, children }) {
  return (
    <div className="dashboard">
      <div className="dashboard-header card">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="dashboard-grid">{children}</div>
    </div>
  );
}

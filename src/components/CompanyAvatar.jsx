const CompanyAvatar = ({ name = '' }) => {
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <div
      className="w-9 h-9 rounded-lg border border-border bg-subtle flex items-center justify-center shrink-0 font-display font-semibold text-sm text-text-primary select-none"
      aria-hidden="true"
    >
      {initial}
    </div>
  );
};

export default CompanyAvatar;


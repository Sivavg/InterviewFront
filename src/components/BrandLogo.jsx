const BrandLogo = ({ size = 34 }) => {
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: 'var(--accent-primary)',
        borderRadius: Math.round(size * 0.24),
        fontSize: Math.round(size * 0.44),
      }}
      className="shrink-0 flex items-center justify-center font-display font-bold tracking-tight text-white select-none"
      aria-hidden="true"
    >
      CP
    </div>
  );
};

export default BrandLogo;

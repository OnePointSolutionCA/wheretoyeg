export function NavLogo({ height = 42, light = false }: { height?: number; light?: boolean }) {
  // Static logo (motion removed on Moe's ask, 2026-12-06).
  // light: white "WhereTo" and mark for the dark header bar; YEG and the road stay coral.
  const src = light ? "/logo-horizontal-white-sm.webp" : "/logo-horizontal-alpha-sm.webp";
  return (
    <img
      src={src}
      alt="WhereToYEG"
      width={364}
      height={150}
      style={{ height: `${height}px`, width: "auto" }}
      className="block max-w-none"
    />
  );
}

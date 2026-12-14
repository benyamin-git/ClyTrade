export function AppBackdrop() {
  return (
    <div aria-hidden="true" className="glass-backdrop">
      <div className="glass-backdrop-pool" />
      <div className="glass-backdrop-scrim" />
      <div className="glass-backdrop-vignette" />
      <div className="glass-backdrop-noise" />
    </div>
  )
}

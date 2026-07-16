export function MuteButton({
  muted, onToggle, style,
}: {
  muted: boolean;
  onToggle: () => void;
  style?: React.CSSProperties;
}) {
return (
  <button
    onClick={onToggle}
    title={muted ? 'Unmute FX' : 'Mute FX'}
    style={{
      background: muted ? '#f87171' : 'rgba(255,255,255,0.85)',
      color: muted ? '#fff' : '#333',
      border: '2px solid #000',
      boxShadow: '2px 2px 0 #000',
      width: 32,
      height: 32,
      padding: 0,
      margin: 0,
paddingTop: window.innerWidth >= 1440 ? 2 : 0,
      cursor: 'pointer',
      userSelect: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      lineHeight: 1,
      fontSize: 16,
      fontFamily: 'serif',
      ...style,
    }}
  >
    <span style={{
      display: 'block',
      lineHeight: 1,
      fontSize: 16,
      marginTop: muted ? 0 : 1.3,
    }}>
      {muted ? '🔇' : '🔊'}
    </span>
  </button>
);
}
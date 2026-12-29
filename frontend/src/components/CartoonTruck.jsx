export default function CartoonTruck({ heading = 0 }) {
  return (
    <div
      className="truck-rig bounce-truck"
      style={{
        transform: `rotate(${heading - 90}deg)`,
        filter: "drop-shadow(0 8px 0 rgba(26,16,51,0.25))",
      }}
      aria-hidden
    >
      <div className="bed" />
      <div className="cab">
        <div className="window" />
      </div>
      <div className="wheel a" />
      <div className="wheel b" />
      <div className="wheel c" />
    </div>
  );
}

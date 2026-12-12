import { Heart } from 'lucide-react';
import { useSaved } from '../context/SavedContext.jsx';

/** Heart toggle. Works inside a <Link> card (stops the click from opening the car). */
export default function SaveButton({ carId, label = false, className = '' }) {
  const { ids, toggle, canSave } = useSaved();
  if (!canSave) return null;
  const on = ids.has(carId);
  return (
    <button
      type="button"
      className={`save-btn ${on ? 'on' : ''} ${label ? 'with-label' : ''} ${className}`}
      aria-pressed={on}
      aria-label={on ? 'Remove from saved cars' : 'Save this car'}
      title={on ? 'Remove from saved cars' : 'Save this car'}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(carId);
      }}
    >
      <Heart size={18} fill={on ? 'currentColor' : 'none'} />
      {label && <span>{on ? 'Saved' : 'Save'}</span>}
    </button>
  );
}

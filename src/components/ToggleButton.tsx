import React, { useState } from 'react';

interface ToggleButtonProps {
  onText: string;
  offText: string;
  action: () => void;
}

export const ToggleButton: React.FC<ToggleButtonProps> = ({ onText, offText, action }) => {
  const [toggleState, setToggleState] = useState(false);

  const handleClick = () => {
    const newToggleState = !toggleState;
    setToggleState(newToggleState);
    action();
  };

  return (
    <button onClick={handleClick}>
      {toggleState ? onText : offText}
    </button>
  );
};

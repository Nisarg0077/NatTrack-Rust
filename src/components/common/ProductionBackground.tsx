import React from 'react';

export const ProductionBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none">
      {/* Subtle Apple Studio Keylight Gradient (Top Center) */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[120vw] max-w-[1400px] h-[350px] opacity-25 dark:opacity-20 blur-[100px]"
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, #1A2744 0%, transparent 70%)',
        }}
      />
    </div>
  );
};

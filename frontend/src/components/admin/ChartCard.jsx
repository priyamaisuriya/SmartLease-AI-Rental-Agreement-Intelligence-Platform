import React from 'react';

const ChartCard = ({ title, action, children }) => {
  return (
    <div className="bg-white p-[24px] rounded-[8px] shadow-sm border border-border flex flex-col h-full min-w-0 hover:border-gold transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-[24px]">
        <h3 className="font-semibold text-ink text-[16px] m-0">{title}</h3>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="flex-1 w-full min-w-0 min-h-[300px]">
        {children}
      </div>
    </div>
  );
};

export default ChartCard;

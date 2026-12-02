import React from 'react';
import { Tooltip } from 'react-bootstrap';

// Keep Bootstrap 4's positioning and arrow classes when using the ref-safe overlay.
export function BootstrapTooltip({ arrowProps, className = '', ...props }) {
  return <Tooltip {...props} className={`bs-tooltip-auto ${className}`}
    arrowProps={{ ...arrowProps, className: 'arrow' }} />;
}

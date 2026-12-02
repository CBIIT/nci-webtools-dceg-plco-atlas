import React from 'react';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js/dist/plotly.min.js';
import './plotly-wrapper.scss';

const Plot = createPlotlyComponent(Plotly);

export const PlotlyWrapper = params => {
  return (
    <Plot
      {...params}
      className={params.className}
      style={params.style}
      data={params.data}
      layout={params.layout}
      config={params.config}
      onClick={params.onClick}
      onHover={params.onHover}
      onRelayout={params.onRelayout}
      onLegendClick={params.onLegendClick}
    />
  );
};

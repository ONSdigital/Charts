// Global variables
const allAnnotations = []

/**
 * Initialises the chart by clearing previous graphics, setting accessibility text,
 * and determining chart size based on the current screen width.
 * @param {string} size - Desired chart size; recalculated based on screen width.
 * @returns {string} 'sm', 'md', or 'lg' depending on breakpoints.
 */
import { globalConfig } from "./globalConfig.js";

/**
 * Calculate Y-axis bounds based on data and config settings.
 * Supports "auto" mode (smart trimming with zero baseline preference),
 * "data" mode (exact data bounds), or custom numeric values.
 * @param {Array} graphicData - Array of data objects with date and category values.
 * @param {Object} config - Configuration object with yDomainMin and yDomainMax settings.
 * @returns {Object} Object with minY and maxY properties.
 */
export function calculateAutoBounds(graphicData, config) {
  // Get categories from the data, excluding date and series columns (includes CI columns)
  const categories = Object.keys(graphicData[0]).filter((k) =>
    k !== 'date' &&
    k !== 'series' &&
    k !== 'name'
  );

  // Calculate data min/max across all categories
  const dataYMin = d3.min(graphicData, d => d3.min(categories, c => d[c]));
  const dataYMax = d3.max(graphicData, d => d3.max(categories, c => d[c]));

  // Handle "data" mode - use exact data bounds without any calculations
  if (config.yDomainMin === "data" && config.yDomainMax === "data") {
    return { minY: dataYMin, maxY: dataYMax };
  }

  const dataRange = dataYMax - dataYMin;

  // Helper function to calculate a single auto bound with smart trimming
  const calculateSingleBound = (dataValue, oppositeBound, isMin) => {
    // Start at zero, or use data value with 15% of data range as padding if beyond zero
    const padding = dataRange * 0.15;
    let base = isMin
      ? (dataValue < 0 ? dataValue - padding : 0)
      : (dataValue > 0 ? dataValue + padding : 0);

    // Check if there's excessive unused space (gap > 50% of range)
    const needsTrimming = isMin ? (dataValue > base) : (dataValue < base);

    if (needsTrimming) {
      const range = isMin ? (oppositeBound - base) : (base - oppositeBound);
      const gap = isMin ? (dataValue - base) : (base - dataValue);

      // If gap > 50% of range, cut the axis but keep 30% of final axis range as cushion
      if (range > 0 && gap / range > 0.50) {
        const cushion = 0.3;
        const newBound = (dataValue - cushion * oppositeBound) / (1 - cushion);
        const isValid = isMin ? (newBound < dataValue) : (newBound > dataValue);

        if (isValid) {
          base = newBound;
        }
      }
    }

    return base;
  };

  let maxY, minY;

  // Handle max Y domain
  if (config.yDomainMax === "auto") {
    maxY = calculateSingleBound(dataYMax, dataYMin, false);
  } else if (config.yDomainMax === "data") {
    maxY = dataYMax;
  } else {
    maxY = config.yDomainMax;
  }

  // Handle min Y domain
  if (config.yDomainMin === "auto") {
    minY = calculateSingleBound(dataYMin, maxY, true);
  } else if (config.yDomainMin === "data") {
    minY = dataYMin;
  } else {
    minY = config.yDomainMin;
  }

  // Validate: ensure maxY is greater than minY
  if (minY >= maxY) {
    console.warn(`calculateAutoBounds: minY (${minY}) >= maxY (${maxY}), swapping values`);
    return { minY: Math.min(minY, maxY), maxY: Math.max(minY, maxY) };
  }

  return { minY, maxY };
}

export function initialise(size, config = {}, overrides = {}) {
  d3.formatDefaultLocale({
    decimal: ".",
    thousands: ",",
    grouping: [3],
    currency: ["£", ""],
  });
  d3.timeFormatDefaultLocale({
    dateTime: "%a %e %b %Y %X",
    date: "%d/%m/%Y",
    time: "%H:%M:%S",
    periods: ["AM", "PM"],
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    shortDays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    shortMonths: ["Jan", "Feb", "Mar", "Apr", "May", "June", "July", "Aug", "Sept", "Oct", "Nov", "Dec"],
  });

  // Merge globalConfig with overrides
  const breakpointConfig = { ...globalConfig, ...overrides };
  const thresholdMedium = breakpointConfig.mediumBreakpoint;
  const thresholdSmall = breakpointConfig.mobileBreakpoint;

  // Set the visually-hidden accessible summary from the chart's config
  if (config.accessibleSummary) {
    d3.select("#accessibleSummary").html(config.accessibleSummary);
  }

  // clear out existing graphics and annotations (if used)
  d3.select("#graphic").selectAll("*").remove();
  d3.select("#legend").selectAll("*").remove();
  d3.select(".mobile-annotation-footnotes-div").selectAll("*").remove();

  // set variables for chart dimensions dependent on width of #graphic
  const graphicWidth = parseInt(d3.select("#graphic").style("width"));
  if (graphicWidth < thresholdSmall) {
    size = "sm";
  } else if (graphicWidth < thresholdMedium) {
    size = "md";
  } else {
    size = "lg";
  }

  return size;
}

/**
 * Calculates the width for individual charts in a grid layout.
 * @param {Object} params
 * @param {number} params.screenWidth - Total available width.
 * @param {number} params.chartEvery - Number of charts per row.
 * @param {Object} params.chartMargin - Chart margins with 'left' and 'right' properties.
 * @param {number} [params.chartGap=10] - Space between charts in pixels.
 * @returns {number} Width of a single chart.
 */
export function calculateChartWidth({
  screenWidth,
  chartEvery,
  chartMargin,
  chartGap = 10,
}) {
  if (config.dropYAxis) {
    // Chart width calculation allowing for {chartGap}px left margin between the charts
    const chartWidth =
      (screenWidth - chartMargin.left - (chartEvery - 1) * chartGap) /
      chartEvery -
      chartMargin.right;
    return chartWidth;
  } else {
    const chartWidth =
      screenWidth / chartEvery - chartMargin.left - chartMargin.right;
    return chartWidth;
  }
}

export function addSvg({ svgParent, chartWidth, height, margin }) {
  return svgParent
    .append("svg")
    .attr("width", chartWidth + margin.left + margin.right)
    .attr("height", height)
    .attr("class", "chart")
    // .style('background-color', '#fff')
    .append("g")
    .attr("transform", "translate(" + margin.left + "," + margin.top + ")");
}

export function addDataLabels({
  svgContainer = svg,
  data,
  chartWidth,
  labelPositionFactor = 7,
  xScaleFunction = x,
  yScaleFunction = y,
  y2function = null,
  colourScale = null,
  requiredContrast = 3,
}) {
  const x0 = xScaleFunction(0);
  const threshold = chartWidth / labelPositionFactor;

  const isSmall = d =>
    Math.abs(xScaleFunction(d.value) - x0) < threshold;

  svgContainer
    .selectAll("text.dataLabels")
    .data(data)
    .join('text')
    .attr('class', 'dataLabels')
    .attr('x', d =>
      getDataLabelX({
        datum: d,
        chartWidth,
        labelPositionFactor,
        xScaleFunction,
      })
    )
    .attr('y', d =>
      y2function
        ? yScaleFunction(d.name) + y2function(d.category) + y2function.bandwidth() / 2
        : yScaleFunction(d.name) + yScaleFunction.bandwidth() / 2
    )
    .attr('dominant-baseline', 'middle')
    .attr('text-anchor', d =>
      isSmall(d)
        ? (d.value > 0 ? 'start' : 'end')
        : (d.value > 0 ? 'end' : 'start')
    )
    .attr('fill', (d) => {
      if (isSmall(d)) {
        return '#414042';
      } else {
        // Label is inside the bar - determine bar color
        let barColor;
        if (colourScale) {
          if (typeof colourScale === 'function') {
            barColor = d.category ? colourScale(d.category) : colourScale(d.name);
          } else {
            barColor = colourScale;
          }
        }

        if (barColor) {
          return getTextColorFromBackground(barColor, requiredContrast);
        }
        return "#ffffff"; // Fallback to white if no color determined
      }
    })
     .attr('stroke', (d) => {
      if (isSmall(d)) {
        return '#ffffff';
      } else {
        return 'none'; // No stroke for labels inside the bar
      }
    })
    .text((d) =>
      d3.format(config.dataLabels.numberFormat)(d.value)
    );
}

export function getDataLabelX({
  datum,
  chartWidth,
  labelPositionFactor = 7,
  xScaleFunction = x,
}) {
  const x0 = xScaleFunction(0);
  const threshold = chartWidth / labelPositionFactor;
  const isSmall =
    Math.abs(xScaleFunction(datum.value) - x0) < threshold;
  const padding = 4;
  const barStart = Math.min(x0, xScaleFunction(datum.value));
  const barEnd = Math.max(x0, xScaleFunction(datum.value));

  return isSmall
    ? (datum.value > 0 ? barEnd + padding : barStart - padding)
    : (datum.value > 0 ? barEnd - padding : barStart + padding);
}

export function addDataLabelsVertical({
  svgContainer = svg,
  data,
  xScaleFunction = x,
  yScaleFunction = y,
  y2function,
  minColumnLabelHeight = 20,
  colourScale = null,
}) {
  svgContainer
    .selectAll("text.dataLabels")
    .data(data)
    .join("text")
    .attr("class", "dataLabels")
    .attr(
      "x",
      (d) =>
        xScaleFunction(d.name) +
        y2function(d.category) +
        y2function.bandwidth() / 2
    )
    .attr("y", (d) => {
      const columnHeight = Math.abs(
        yScaleFunction(d.value) - yScaleFunction(0)
      );
      if (d.value > 0) {
        if (columnHeight < minColumnLabelHeight) {
          return yScaleFunction(d.value) - 5; // Outside the column (above)
        } else {
          return yScaleFunction(d.value) + 12; // Inside the column (bottom)
        }
      } else {
        if (columnHeight < minColumnLabelHeight) {
          return yScaleFunction(0) - 5; // Outside the column (above)
        } else {
          return yScaleFunction(d.value) - 10; // Inside the column (bottom)
        }
      }
    })
    .attr("text-anchor", "middle")
    .attr("dominant-baseline", (d) => {
      const columnHeight = Math.abs(
        yScaleFunction(d.value) - yScaleFunction(0)
      );
      if (d.value > 0) {
        if (columnHeight < minColumnLabelHeight) {
          return "auto"; // Outside the column (above)
        } else {
          return "middle"; // Inside the column (bottom)
        }
      } else {
        if (columnHeight < minColumnLabelHeight) {
          return "auto"; // Outside the column (above)
        } else {
          return "middle"; // Inside the column (bottom)
        }
      }
    })
    .attr("fill", (d) => {
      const columnHeight = Math.abs(
        yScaleFunction(d.value) - yScaleFunction(0)
      );
      if (columnHeight < minColumnLabelHeight) {
        return "#414042"; // Outside the column
      } else {
        // Label is inside the column - determine bar color
        let barColor;
        if (colourScale) {
          if (typeof colourScale === 'function') {
            barColor = d.category ? colourScale(d.category) : colourScale(d.name);
          } else {
            barColor = colourScale;
          }
        }

        if (barColor) {
          return getTextColorFromBackground(barColor);
        }
        return "#ffffff"; // Fallback to white if no color determined
      }
    })
    .text((d) => d3.format(config.dataLabels.numberFormat)(d.value));
}

export function addChartTitleLabel({
  svgContainer = svg, //Default values, but can be overwritten in the function call
  xPosition = 0, //Default values, but can be overwritten in the function call
  yPosition = -15, //Default values, but can be overwritten in the function call
  text,
  wrapWidth,
}) {
  svgContainer
    .append("g")
    .attr("transform", "translate(0, 0)")
    .append("text")
    .attr("x", xPosition)
    .attr("y", yPosition)
    // .attr('dy', -15)
    .attr("class", "title")
    .text(text)
    .attr("text-anchor", "start")
    .call(wrap, wrapWidth);
}

export function addAxisLabel({
  svgContainer = svg,
  xPosition,
  yPosition,
  text,
  textAnchor = "end",
  wrapWidth,
}) {
  svgContainer
    .append("g")
    .append("text")
    .attr("x", xPosition)
    .attr("y", yPosition)
    .attr("class", "axis--label")
    .text(text)
    .attr("text-anchor", textAnchor)
    .call(wrap, wrapWidth);
}

export function addSource(elementId, sourceText) {
  if (sourceText.startsWith("Source"))
    console.error('Source text should not start with "Source".');
  if (sourceText.includes(" - "))
    console.warn("Source text should use an en dash instead of -.");
  d3.select("#" + elementId).text("Source: " + sourceText);
}

export function diamondShape(sideLength = 10) {
  // Calculate the distance from center to each point (diamond with sideLength sides)
  const distance = sideLength / Math.sqrt(2);

  // Define the diamond shape as a path
  const path = `
    M 0 ${-distance}
    L ${distance} 0
    L 0 ${distance}
    L ${-distance} 0
    Z
  `;

  return path; // Return the path string
}

export function getIndexedShape(index) {
  const shapeIndex = index % 6;
  const isFilled = shapeIndex < 3;
  const shapeType = shapeIndex % 3;
  const shape = shapeType === 0 ? "circle" : shapeType === 1 ? "square" : "diamond";

  return { shape, isFilled };
}

export function drawShapeMarker({
  svg,
  shape,
  color,
  x,
  y,
  size,
  className,
  isFilled = true,
  diamondSize,
}) {
  const fill = isFilled ? color : "white";
  const resolvedDiamondSize = diamondSize ?? size * 1.75;

  if (shape === "circle") {
    const circle = svg
      .append("circle")
      .attr("cx", x)
      .attr("cy", y)
      .attr("r", size)
      .style("fill", fill)
      .style("stroke", color);

    if (className) {
      circle.attr("class", className);
    }
    return;
  }

  if (shape === "square") {
    const rect = svg
      .append("rect")
      .attr("x", x - size)
      .attr("y", y - size)
      .attr("width", size * 2)
      .attr("height", size * 2)
      .style("fill", fill)
      .style("stroke", color);

    if (className) {
      rect.attr("class", className);
    }
    return;
  }

  const group = svg.append("g").attr("transform", `translate(${x}, ${y})`);

  if (className) {
    group.attr("class", className);
  }

  group
    .append("path")
    .attr("d", diamondShape(resolvedDiamondSize))
    .style("fill", fill)
    .style("stroke", color);
}

export function drawIndexedLegendShape({
  svg,
  index,
  color,
  size = 4,
  diamondSize = 7,
  useLines = false,
}) {
  if (useLines) {
    // Draw a line instead of a shape marker
    svg
      .append("line")
      .attr("x1", 0)
      .attr("y1", 6)
      .attr("x2", 20)
      .attr("y2", 6)
      .attr("stroke", color)
      .attr("stroke-width", 3)
      .attr("stroke-linecap", "round");
  } else {
    const { shape, isFilled } = getIndexedShape(index);

    drawShapeMarker({
      svg,
      shape,
      color,
      x: 6,
      y: 6,
      size,
      isFilled,
      diamondSize,
    });
  }
}

export function drawIndexedLineEndMarker({
  svg,
  index,
  color,
  x,
  y,
  size = 4,
  diamondSize = 7,
  className = "line-end",
}) {
  const { shape, isFilled } = getIndexedShape(index);

  drawShapeMarker({
    svg,
    shape,
    color,
    x,
    y,
    size,
    className,
    isFilled,
    diamondSize,
  });
}

// Point markers are drawn series by series, so later lines and label leader lines can be painted over them.
// Call once lines and labels are drawn: point markers go on top, then line-end markers above them.
export function raisePointMarkers(svg) {
  svg.selectAll(".point-marker").raise();
  svg.selectAll(".line-end").raise();
}

// text wrap functions
export function wrap(text, width) {
  text.each(function () {
    let text = d3.select(this),
      words = text.text().split(/\s+/).reverse(),
      word,
      line = [],
      lineNumber = 0,
      lineHeight = 1.1, // ems
      y = text.attr("y") ? text.attr("y") : 0,
      x = text.attr("x") ? text.attr("x") : 0,
      dy = parseFloat(text.attr("dy")),
      tspan = text.text(null).append("tspan").attr("x", x);
    while ((word = words.pop())) {
      line.push(word);
      tspan.text(line.join(" "));
      if (tspan.node().getComputedTextLength() > width) {
        line.pop();
        tspan.text(line.join(" "));
        line = [word];
        tspan = text
          .append("tspan")
          .attr("x", x)
          .attr("dy", lineHeight + "em")
          .text(word);
      }
    }
    let breaks = text.selectAll("tspan").size();
    text.attr("y", function () {
      return y - 6 * (breaks - 1);
    });
  });
}

export function wrap2(
  text,
  width,
  dyAdjust,
  lineHeightEms,
  lineHeightSquishFactor,
  splitOnHyphen,
  centreVertically
) {
  // Use default values for the last three parameters if values are not provided.
  if (!lineHeightEms) lineHeightEms = 1.05;
  if (!lineHeightSquishFactor) lineHeightSquishFactor = 1;
  if (splitOnHyphen == null) splitOnHyphen = true;
  if (centreVertically == null) centreVertically = "middle";

  text.each(function () {
    var text = d3.select(this),
      x = text.attr("x"),
      y = text.attr("y");

    var words = [];
    text
      .text()
      .split(/\s+/)
      .forEach(function (w) {
        if (splitOnHyphen) {
          var subWords = w.split("-");
          for (var i = 0; i < subWords.length - 1; i++)
            words.push(subWords[i] + "-");
          words.push(subWords[subWords.length - 1] + " ");
        } else {
          words.push(w + " ");
        }
      });

    text.text(null); // Empty the text element

    // `tspan` is the tspan element that is currently being added to
    var tspan = text.append("tspan");

    var line = ""; // The current value of the line
    var prevLine = ""; // The value of the line before the last word (or sub-word) was added
    var nWordsInLine = 0; // Number of words in the line
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      prevLine = line;
      line = line + word;
      ++nWordsInLine;
      tspan.text(line.trim());
      if (tspan.node().getComputedTextLength() > width && nWordsInLine > 1) {
        // The tspan is too long, and it contains more than one word.
        // Remove the last word and add it to a new tspan.
        tspan.text(prevLine.trim());
        prevLine = "";
        line = word;
        nWordsInLine = 1;
        tspan = text.append("tspan").text(word.trim());
      }
    }

    var tspans = text.selectAll("tspan");

    var h = lineHeightEms;
    // Reduce the line height a bit if there are more than 2 lines.
    if (tspans.size() > 2)
      for (var i = 0; i < tspans.size(); i++) h *= lineHeightSquishFactor;

    tspans.each(function (d, i) {
      // Calculate the y offset (dy) for each tspan so that the vertical centre
      // of the tspans roughly aligns with the text element's y position.
      var dy = i * h + dyAdjust;
      if (centreVertically === "middle") {
        dy -= ((tspans.size() - 1) * h) / 2;
      } else if (centreVertically === "top") {
        dy -= tspans.size() * h; // Shift the text up by its entire height
      } else {
        // For any other value of centreVertically (including "bottom"), do nothing (default behavior).
      }
      d3.select(this)
        .attr("y", y)
        .attr("x", x)
        .attr("dy", dy + "em");
    });
  });
}

export function wrapStyled(text, width, lineHeightEms = 1.1) {
  text.each(function () {
    const textSel = d3.select(this);
    const x = textSel.attr("x");
    const y = textSel.attr("y");
    let lineCount = 0;

    // Extract inline tspans (styled parts)
    const parts = [];
    textSel.selectAll("tspan").each(function () {
      const t = d3.select(this);
      parts.push({
        text: t.text(),
        fontWeight: t.attr("font-weight") || "400",
        fill: t.attr("fill"),
        dx: t.attr("dx")
      });
    });

    textSel.text(null); // clear everything

    let lineTspan = textSel.append("tspan").attr("dy", "0.35em");
    lineCount++


    parts.forEach(part => {
      const words = part.text.split(/\s+/);

      words.forEach((word, i) => {
        const spacer = i === 0 ? "" : " ";
        const testTspan = lineTspan.append("tspan")
          .attr("font-weight", part.fontWeight)
          .attr("fill", part.fill)
          .attr('dx', i == 0 ? part.dx : 0)
          .text(spacer + word);

        if (lineTspan.node().getComputedTextLength() > width) {
          testTspan.remove();

          lineTspan = textSel.append("tspan")
            .attr("x", x)
            .attr("dy", lineHeightEms + "em");
          lineCount++

          lineTspan.append("tspan")
            .attr("font-weight", part.fontWeight)
            .attr("fill", part.fill)
            .text(word);

        }
      });
    });

    textSel.attr("data-line-count", lineCount);
  });
}


//Annotations

// ========== UTILITY FUNCTIONS ==========
function generateAnnotationId() {
  return `annotation-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

function getTextPositionOffsets(position, variant = "arrow") {
  const positions = {
    arrow: {
      above: { x: 0, y: 0, anchor: "middle", wrap: "top" },
      below: { x: 0, y: 10, anchor: "middle", wrap: "bottom" },
      left: { x: -10, y: 0, anchor: "end", wrap: "middle" },
      right: { x: 10, y: 0, anchor: "start", wrap: "middle" },
      default: { x: 0, y: 0, anchor: "start", wrap: "middle" }
    },
    verticalLine: {
      left: { x: -9, anchor: "end", wrap: "middle" },
      right: { x: 9, anchor: "start", wrap: "middle" }
    },
    horizontalLine: {
      above: { y: -10, anchor: "start", wrap: "middle" },
      below: { y: 10, anchor: "start", wrap: "middle" }
    },
    verticalRange: {
      right: { x: 10, anchor: "start", wrap: "middle" },
      left: { x: -10, anchor: "end", wrap: "middle" }
    }
  };
  return positions[variant][position] || positions[variant].default;
}

function getTextPositionOffsetsForRange(position, enclosure, orientation) {
  const positions = {
    vertical: {
      left: {
        inside: { x: 10, anchor: "start", wrap: "middle", start: "start" },
        outside: { x: -10, anchor: 'end', wrap: "middle", start: "start" }
      },
      right: {
        inside: { x: -10, anchor: 'end', wrap: "middle", start: "end" },
        outside: { x: 10, anchor: 'start', wrap: "middle", start: "end" }
      }
    },
    horizontal: {
      above: {
        inside: { y: 10, anchor: 'start', wrap: 'middle', start: 'top' },
        outside: { y: -10, anchor: 'start', wrap: 'middle', start: 'top' }
      },
      below: {
        inside: { y: -10, anchor: 'start', wrap: 'middle', start: 'bottom' },
        outside: { y: -10, anchor: 'start', wrap: 'middle', start: 'bottom' }
      }
    }
  };
  return positions[orientation][position][enclosure];
}

function appendWrappedText(svg, x, y, text, id, anchor, wrapWidth, centerWrap) {
  return svg.append('text')
    .attr('x', x)
    .attr('y', y)
    .attr('class', `annotation annotation-text ${id}`)
    .text(text)
    .attr('text-anchor', anchor)
    .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
}

function appendBaseMarker(svg, x, y, id) {
  return svg.append("circle")
    .attr("class", `annotation annotation-marker base-marker ${id}`)
    .attr("cx", x)
    .attr("cy", y)
    .attr("r", 3)
    .style("fill", "green")
    .style("stroke", "darkgreen")
    .style("stroke-width", 1);
}

// Adds defs to svg for arrowheads
export function setupArrowhead(svgContainer) {
  const svgDefs = svgContainer.append("svg:defs");
  const arrowheadMarker = svgDefs
    .append("svg:marker")
    .attr("id", "annotation_arrowhead")
    .attr("class", "annotation_arrow")
    .attr("refX", 9)
    .attr("refY", 10)
    .attr("markerWidth", 20)
    .attr("markerHeight", 20)
    .attr("orient", "auto");
  arrowheadMarker
    .append("path")
    .attr("stroke", "context-stroke")
    .attr("fill", "none")
    .attr("d", "M2,5 L10,10 L2,15");

  const arrowheadLeft = svgDefs
    .append("svg:marker")
    .attr("id", "annotation_arrowhead_left")
    .attr("class", "annotation_arrow_left")
    .attr("refX", 3.27)
    .attr("refY", 3.86)
    .attr("markerWidth", 20)
    .attr("markerHeight", 20)
    .attr("orient", "auto");
  arrowheadLeft
    .append("path")
    .attr("stroke", "context-stroke")
    .attr("fill", "none")
    .attr("d", "M0.881836 1.45544L3.27304 3.84665L0.846591 6.2731");

  const arrowheadRight = svgDefs
    .append("svg:marker")
    .attr("id", "annotation_arrowhead_right")
    .attr("class", "annotation_arrow_right")
    .attr("refX", 3.27)
    .attr("refY", 3.86)
    .attr("markerWidth", 20)
    .attr("markerHeight", 20)
    .attr("orient", "auto");
  arrowheadRight
    .append("path")
    .attr("stroke", "context-stroke")
    .attr("fill", "none")
    .attr("d", "M0.881836 1.45544L3.27304 3.84665L0.846591 6.2731");
}

export function setupMobileAnnotations() {
  // Select the body as the parent container.
  const parent = d3.select("body");

  // Check if the div already exists within the body.
  if (parent.select("div.mobile-annotation-footnotes-div").empty()) {
    // If it doesn't exist, insert a new div and add the class.
    parent.insert("div", "#source") // Inserts before the first child div
      .attr("class", "mobile-annotation-footnotes-div");
  } else {
    parent.select("div.mobile-annotation-footnotes-div").selectAll("*").remove()
  }
}

export function setupAnnotationToolbar() {
  const parent = d3.select("body");

  // ---- Toolbar setup ----
  if (parent.select("div#annotation-toolbar").empty()) {
    parent
      .insert("div", "#graphic")
      .attr("id", "annotation-toolbar");
  } else {
    parent.select("div#annotation-toolbar").selectAll("*").remove();
  }

  // ---- Annotation control panel setup ----
  const sourceH5 = d3.select("h5#source");

  if (!sourceH5.empty() && d3.select("#annotation-control-panel").empty()) {
    const panel = document.createElement("div");
    panel.id = "annotation-control-panel";

    // Insert *after* h5#source
    sourceH5.node().after(panel);
  }
}



function drawCurve(xCoord, yCoord, xDifference, yDifference, curveRight) {
  //the height of the curve, as a proportion of the length of direct line from A to B. Default should be 0.25
  var curveHeight = 0.25;

  //   var xDifference = x2 - x1
  //   var yDifference = y2 - y1
  //pythag to get the length of the line
  var M =
    Math.sqrt(Math.pow(xDifference, 2) + Math.pow(yDifference, 2)) *
    curveHeight;
  if (curveRight == true) {
    var M = 0 - M;
  }

  // Find midpoint J
  var Jx = xCoord + xDifference / 2;
  var Jy = yCoord + yDifference / 2;

  // We need a and b to find theta, and we need to know the sign of each to make sure that the orientation is correct.
  //   var a = x2 - x1
  var asign = xDifference < 0 ? -1 : 1;
  //   var b = y2 - y1
  var bsign = yDifference < 0 ? -1 : 1;
  var theta = Math.atan(yDifference / xDifference);

  // Find the point that's perpendicular to J on side
  var costheta = asign * Math.cos(theta);
  var sintheta = asign * Math.sin(theta);

  // Find c and d
  var c = M * sintheta;
  var d = M * costheta;

  // Use c and d to find Kx and Ky
  var Kx = Jx - c;
  var Ky = Jy + d;

  var x2coord = xCoord + xDifference;
  var y2coord = yCoord + yDifference;

  return (
    "M" +
    x2coord +
    "," +
    y2coord +
    "Q" +
    Kx +
    "," +
    Ky +
    " " +
    xCoord +
    "," +
    yCoord
  );
}

function annotationMobileAlternative(
  svgName,
  xValue,
  yValue,
  TextOffsetX,
  MobileCircleOffsetX,
  MobileCircleOffsetY,
  mobileTextLetter,
  wrapWidth,
  thisText,
  wrap2,
  centerWrap
) {
  // Add circle to the main SVG
  svgName.append('circle')
    .attr('cx', xValue + 1.7 * (TextOffsetX) + MobileCircleOffsetX)
    .attr('cy', yValue + MobileCircleOffsetY)
    .attr('r', 9)
    .attr('class', 'annotation mobile-annotation-circle');

  // Add number inside circle
  svgName.append('text')
    .attr('x', xValue + 1.7 * (TextOffsetX) + MobileCircleOffsetX)
    .attr('y', yValue + MobileCircleOffsetY)
    .attr('class', 'annotation mobile-annotation-circle-text')
    .text(mobileTextLetter)
    .attr("text-anchor", "middle")
    .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);

  // Create footnote
  const emptyFootnotesDiv = d3.select(".mobile-annotation-footnotes-div");

  const footnoteRowDiv = emptyFootnotesDiv
    .append("div")
    .attr("class", "mobile-annotation-footnote-row")
    .style("background-color", "none")
    .style("display", "flex")
    .style("font-size", "14px");

  // Add SVG circle and number to footnote
  const svg = footnoteRowDiv
    .append("svg")
    .attr("width", "30")
    .attr("height", "23")
    .style("background-color", "none");

  svg
    .append("circle")
    .attr("cx", 15)
    .attr("cy", 10)
    .attr("r", 9)
    .attr("class", "mobile-annotation-circle");

  svg
    .append("text")
    .attr("x", 15)
    .attr("y", 15)
    .attr("text-anchor", "middle")
    .attr("class", "mobile-annotation-circle-text")
    .text(mobileTextLetter);

  // Add text description to footnote
  footnoteRowDiv.append("div").attr("height", "23").text(thisText);
}

export function addAnnotationText(
  svgName,
  xValue,
  yValue, TextOffsetX, TextOffsetY, thisText, textAnchor, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY, size, editable = false, id) {

  let centerWrap = 'middle';
  const annotationId = id || generateAnnotationId();

  if (mobileText != true || size == "lg") {
    //adds text

    appendWrappedText(svgName, xValue + TextOffsetX, yValue + TextOffsetY, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      appendBaseMarker(svgName, xValue, yValue, annotationId);

      // Make text clickable to open modal
      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit text annotation",
            currentText: thisText,
            currentWrapWidth: wrapWidth,
            showPosition: false,
            onApply: function (newValues) {
              thisText = newValues.text;
              wrapWidth = newValues.wrapWidth;

              const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

              allAnnotations[annotationIndex] = {
                ...allAnnotations[annotationIndex],
                label: thisText,
                text: {
                  ...allAnnotations[annotationIndex].text,
                  wrapWidth: wrapWidth
                }
              };


              // Update the text
              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
            }
          });
        });
    }
  }
  else {
    annotationMobileAlternative(
      svgName,
      xValue,
      yValue,
      TextOffsetX,
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

function openAnnotationModal(config) {
  // Create modal overlay
  const modal = d3.select("body")
    .append("div")
    .attr("class", "annotation-modal")
    .style("position", "fixed")
    .style("top", "0")
    .style("left", "0")
    .style("width", "100%")
    .style("height", "100%")
    .style("background", "rgba(0,0,0,0.5)")
    .style("z-index", "1000")
    .style("display", "flex")
    .style("align-items", "center")
    .style("justify-content", "center");

  // Create modal content
  const modalContent = modal.append("div")
    .style("background", "white")
    .style("padding", "20px")
    .style("border-radius", "8px")
    .style("max-width", "400px")
    .style("width", "90%");

  modalContent.append("h3").text(config.title || "Edit Annotation");

  // Text input
  const textInput = modalContent.append("input")
    .attr("type", "text")
    .attr("value", config.currentText)
    .style("width", "100%")
    .style("margin", "10px 0")
    .style("padding", "5px");

  // Conditionally add text position select(s)
  let positionSelects = [];
  if (config.showPosition && config.positionOptions) {
    // Check if it's a multi-dimensional array or single array
    const isMultiDimensional = Array.isArray(config.positionOptions[0]);
    const positionGroups = isMultiDimensional ? config.positionOptions : [config.positionOptions];
    const currentPositions = Array.isArray(config.currentPosition) ? config.currentPosition : [config.currentPosition];
    const labels = config.positionLabels || ["Text Position"];

    positionGroups.forEach((options, index) => {
      const label = labels[index] || `Position ${index + 1}`;
      modalContent.append("label").text(label + ":");

      const positionSelect = modalContent.append("select")
        .style("width", "100%")
        .style("margin", "10px 0")
        .style("padding", "5px");

      options.forEach(pos => {
        positionSelect.append("option")
          .attr("value", pos)
          .property("selected", pos === (currentPositions[index] || currentPositions[0]))
          .text(pos);
      });

      positionSelects.push(positionSelect);
    });
  }

  // Wrap width input
  modalContent.append("label").text("Text Wrap Width:");
  const wrapInput = modalContent.append("input")
    .attr("type", "number")
    .attr("value", config.currentWrapWidth)
    .style("width", "100%")
    .style("margin", "10px 0")
    .style("padding", "5px");

  // Buttons
  const buttonContainer = modalContent.append("div")
    .style("margin-top", "20px")
    .style("text-align", "right");

  buttonContainer.append("button")
    .text("Cancel")
    .style("margin-right", "10px")
    .style("padding", "8px 16px")
    .on("click", () => modal.remove());

  buttonContainer.append("button")
    .text("Apply")
    .style("padding", "8px 16px")
    .style("background", "#007bff")
    .style("color", "white")
    .style("border", "none")
    .style("border-radius", "4px")
    .on("click", function () {
      const newValues = {
        text: textInput.property("value"),
        wrapWidth: +wrapInput.property("value")
      };

      if (config.showPosition && positionSelects.length > 0) {
        if (positionSelects.length === 1) {
          // Single position select - return as string for backward compatibility
          newValues.position = positionSelects[0].property("value");
        } else {
          // Multiple position selects - return as array
          newValues.position = positionSelects.map(select => select.property("value"));
        }
      }

      config.onApply(newValues);
      modal.remove();
    });
}


export function addAnnotationArrow(svgName, xValue, yValue, arrowOffsetX, arrowOffsetY, xLength, yLength, curve, thisText, textPosition, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY, size, editable = false, id) {

  let TextOffsetX, TextOffsetY, textAnchor, centerWrap, curveRight;
  const annotationId = id || generateAnnotationId();

  if (curve == 'right') { curveRight = false } else { curveRight = true }

  ({ x: TextOffsetX, y: TextOffsetY, anchor: textAnchor, wrap: centerWrap } = getTextPositionOffsets(textPosition, "arrow"));

  if (mobileText != true || size == "lg") {
    //desktop
    svgName.append("path")
      .attr("class", `annotation annotation_arrow ${annotationId}`)
      // .data()
      .attr("d", function (d) {
        return drawCurve(
          //arrow start x and y values
          xValue + arrowOffsetX,
          yValue + arrowOffsetY,

          //arrow end x and y values
          xLength,
          yLength,

          //arrow is curving right rather than left
          curveRight
        );
      })
      //attaches the arrowhead
      .attr("marker-end", "url(#annotation_arrowhead)");

    //adds text
    appendWrappedText(svgName, xValue + xLength + TextOffsetX + arrowOffsetX, yValue + yLength + TextOffsetY + arrowOffsetY, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      // Make text clickable to open modal
      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit arrow annotation",
            currentText: thisText,
            currentPosition: [textPosition, curve],
            currentWrapWidth: wrapWidth,
            showPosition: true,
            positionOptions: [["above", "below", "left", "right"], ["left", "right"]],
            positionLabels: ["position", 'curve'],
            onApply: function (newValues) {
              thisText = newValues.text;
              [textPosition, curve] = newValues.position;
              wrapWidth = newValues.wrapWidth;



              updatePositions();

              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .attr('text-anchor', textAnchor)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);


            }
          });
        });

      appendBaseMarker(svgName, xValue, yValue, annotationId);

      const tailHandle = svgName.append("circle")
        .attr("class", `annotation annotation-handle tail-handle ${annotationId}`)
        .attr("cx", xValue + arrowOffsetX)
        .attr("cy", yValue + arrowOffsetY)
        .attr("r", 5)
        .style("fill", "blue")
        .style("cursor", "move")
        .call(d3.drag()
          .on("drag", function (event) {
            const newX = event.x - xValue;
            const newY = event.y - yValue;
            arrowOffsetX = newX;
            arrowOffsetY = newY;
            updatePositions();
          })
        );

      const headHandle = svgName.append("circle")
        .attr("class", `annotation annotation-handle head-handle ${annotationId}`)
        .attr("cx", xValue + xLength + arrowOffsetX)
        .attr("cy", yValue + yLength + arrowOffsetY)
        .attr("r", 5)
        .style("fill", "red")
        .style("cursor", "move")
        .call(d3.drag()
          .on("drag", function (event) {
            xLength = event.x - xValue - arrowOffsetX;
            yLength = event.y - yValue - arrowOffsetY;
            updatePositions();
          })
        );
    }


    function updatePositions() {
      if (curve == 'right') { curveRight = false } else { curveRight = true }

      // Update arrow path
      svgName.select(`.annotation_arrow.${annotationId}`)
        .attr("d", drawCurve(
          xValue + arrowOffsetX,
          yValue + arrowOffsetY,
          xLength,
          yLength,
          curveRight
        ));

      // Update handles
      svgName.select(`.tail-handle.${annotationId}`)
        .attr("cx", xValue + arrowOffsetX)
        .attr("cy", yValue + arrowOffsetY);

      svgName.select(`.head-handle.${annotationId}`)
        .attr("cx", xValue + xLength + arrowOffsetX)
        .attr("cy", yValue + yLength + arrowOffsetY);

      // Recalculate text position offsets
      if (textPosition == "above") {
        TextOffsetX = 0; TextOffsetY = 0; textAnchor = 'middle'; centerWrap = "top";
      } else if (textPosition == "below") {
        TextOffsetX = 0; TextOffsetY = 10; textAnchor = 'middle'; centerWrap = "bottom";
      } else if (textPosition == "left") {
        TextOffsetX = -10; TextOffsetY = 0; textAnchor = "end"; centerWrap = 'middle';
      } else if (textPosition == "right") {
        TextOffsetX = 10; TextOffsetY = 0; textAnchor = "start"; centerWrap = 'middle';
      }

      // Update text element position
      const textElement = svgName.select(`.annotation-text.${annotationId}`);
      textElement
        .attr('x', xValue + xLength + TextOffsetX + arrowOffsetX)
        .attr('y', yValue + yLength + TextOffsetY + arrowOffsetY);

      // Update all tspan positions
      textElement.selectAll('tspan')
        .attr('x', xValue + xLength + TextOffsetX + arrowOffsetX)
        .attr('y', yValue + yLength + TextOffsetY + arrowOffsetY);


      const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

      allAnnotations[annotationIndex] = {
        ...allAnnotations[annotationIndex],
        label: thisText,
        text: {
          ...allAnnotations[annotationIndex].text,
          wrapWidth: wrapWidth,
          position: textPosition
        },
        arrow: {
          ...allAnnotations[annotationIndex].arrow,
          arrowOffsetX: arrowOffsetX,
          arrowOffsetY: arrowOffsetY,
          lengthX: xLength,
          lengthY: yLength,
          curve: curve
        }
      };
    }
  } else {
    //mobile alternative
    annotationMobileAlternative(
      svgName,
      xValue,
      yValue,
      TextOffsetX,
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

export function addDirectionArrow(svgName,
  direction,
  arrowAnchor,
  xValue, yValue, thisText, wrapWidth, wrapVerticalAlign = "middle", arrowColour = "#414042", editable = false, id) {

  let textAnchor = 'start', textOffsetX = 0, thisPath;
  const annotationId = id || generateAnnotationId();

  ({ textOffsetX, textAnchor, thisPath } = setDirectionArrow(direction, arrowAnchor));

  svgName.append('path')
    .attr("d", thisPath)
    .attr("class", `annotation direction-arrow ${annotationId}`)
    .attr("stroke", arrowColour)
    .attr("transform", "translate(" + xValue + "," + yValue + ")");;

  appendWrappedText(svgName, xValue + textOffsetX, yValue, thisText, annotationId, textAnchor, wrapWidth, wrapVerticalAlign)

  if (editable) {
    svgName.select(`.annotation-text.${annotationId}`)
      .style("cursor", "pointer")
      .on("click", function (event) {
        event.stopPropagation();
        openAnnotationModal({
          title: "Edit vertical line annotation",
          currentText: thisText,
          currentPosition: [direction, arrowAnchor],
          currentWrapWidth: wrapWidth,
          showPosition: true,
          positionLabels: ["Direction", 'Arrow anchor'],
          positionOptions: [["left", "right", "down", "up"], ["start", "end"]],
          onApply: function (newValues) {
            thisText = newValues.text;
            [direction, arrowAnchor] = newValues.position;
            wrapWidth = newValues.wrapWidth;

            ({ textOffsetX, textAnchor, thisPath } = setDirectionArrow(direction, arrowAnchor));

            const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

            allAnnotations[annotationIndex] = {
              ...allAnnotations[annotationIndex],
              label: thisText,
              text: {
                ...allAnnotations[annotationIndex].text,
                wrapWidth: wrapWidth,
              },
              arrow: {
                ...allAnnotations[annotationIndex].arrow,
                direction: direction,
              },
              position: {
                ...allAnnotations[annotationIndex].position,
                anchor: arrowAnchor
              }
            };

            svgName.select(`.direction-arrow.${annotationId}`)
              .attr("d", thisPath)

            svgName.select(`.annotation-text.${annotationId}`)
              .text(thisText)
              .attr('x', xValue + textOffsetX)
              .attr('text-anchor', textAnchor)
              .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, wrapVerticalAlign);
          }
        });
      });
  }

}

function setDirectionArrow(direction = 'right', arrowAnchor = 'start') {
  const textPadding = 5;
  const arrowOffset = 6

  let textOffsetX = 0;
  let textAnchor = 'start'

  if (arrowAnchor === 'start') {
    textAnchor = "start";
    textOffsetX = arrowOffset + textPadding;
  } else if (arrowAnchor === 'end') {
    textAnchor = "end";
    textOffsetX = -arrowOffset - textPadding;
  }

  const paths = {
    left: "M -5.5 0 L 5.5 -0 M -5.5 0 L -1.5 -4 M -5.5 0 L -1.5 4",
    right: "M 5.5 -0 L -5.5 0 M 5.5 -0 L 1.5 4 M 5.5 -0 L 1.5 -4",
    up: "M -0 -5.5 L 0 5.5 M -0 -5.5 L 4 -1.5 M -0 -5.5 L -4 -1.5",
    down: "M 0 5.5 L -0 -5.5 M 0 5.5 L -4 1.5 M 0 5.5 L 4 1.5"
  }

  return {
    textOffsetX,
    textAnchor,
    thisPath: paths[direction]
  };
}



/**
 * Adds a vertical annotation line to a chart, with optional text and mobile-friendly alternatives.
 * @param {Object} svgName - D3 SVG selection.
 * @param {number} height - Height of the line.
 * @param {number} xValue - X-coordinate of the line.
 * @param {string} thisText - Annotation text.
 * @param {string} textPosition - 'left' or 'right' for text placement.
 * @param {number} [yValue=10] - Y-coordinate for text.
 * @param {number} wrapWidth - Width for text wrapping.
 * @param {boolean} mobileText - Use mobile annotation alternative if true.
 * @param {string} mobileTextLetter - Identifier for mobile text version.
 * @param {number} MobileCircleOffsetX - Horizontal offset for mobile circle.
 * @param {number} MobileCircleOffsetY - Vertical offset for mobile circle.
 * @param {boolean} moveToBack - If true, sends line behind other elements.
 * @param {string} size - Chart size ('sm', 'md', 'lg').
 * @param {boolean} editable - If true can edit annotation
 */
export function addAnnotationLineVertical(svgName, height, xValue, thisText, textPosition = 'right', yValue, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY, moveToBack, size, editable = false, id) {
  let TextOffsetX, textAnchor, centerWrap;
  const annotationId = id || generateAnnotationId();

  if (!yValue) yValue = 10;

  ({ x: TextOffsetX, anchor: textAnchor, wrap: centerWrap } = getTextPositionOffsets(textPosition, "verticalLine"));

  svgName
    .append("line")
    //the 0.5 gets line placed exactly
    .attr('x1', xValue + 0.5)
    .attr('x2', xValue + 0.5)
    .attr('y1', 0)
    .attr('y2', height)
    .attr('class', `annotation annotation-line ${annotationId}`)
    .filter(function () {
      return moveToBack == true;
    })
    .lower();

  if (mobileText != true || size == "lg") {
    appendWrappedText(svgName, xValue + TextOffsetX, yValue, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      appendBaseMarker(svgName, xValue, yValue, annotationId)

      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit vertical line annotation",
            currentText: thisText,
            currentPosition: textPosition,
            currentWrapWidth: wrapWidth,
            showPosition: true,
            positionOptions: ["left", "right"],
            onApply: function (newValues) {
              thisText = newValues.text;
              textPosition = newValues.position;
              wrapWidth = newValues.wrapWidth;

              ({ x: TextOffsetX, anchor: textAnchor, wrap: centerWrap } = getTextPositionOffsets(textPosition, "verticalLine"));

              const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

              allAnnotations[annotationIndex] = {
                ...allAnnotations[annotationIndex],
                label: thisText,
                text: {
                  ...allAnnotations[annotationIndex].text,
                  wrapWidth: wrapWidth,
                },
                position: {
                  ...allAnnotations[annotationIndex].position,
                  text: textPosition
                }
              };


              // Update the text
              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .attr('x', xValue + TextOffsetX)
                .attr('text-anchor', textAnchor)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
            }
          });
        });
    }
  }
  else {
    annotationMobileAlternative(
      svgName,
      xValue,
      yValue,
      TextOffsetX,
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

/**
 * Adds a horizontal annotation line with optional text and mobile-friendly alternative.
 * @param {Object} svgName - D3 SVG selection.
 * @param {number} width - Width of the line.
 * @param {number} yValue - Y-coordinate of the line.
 * @param {string} thisText - Annotation text.
 * @param {string} textPosition - 'above' or 'below' for text placement.
 * @param {number} [xValue=10] - X-coordinate for text.
 * @param {number} wrapWidth - Width for text wrapping.
 * @param {boolean} mobileText - Use mobile annotation alternative if true.
 * @param {string} mobileTextLetter - Identifier for mobile text version.
 * @param {number} MobileCircleOffsetX - Horizontal offset for mobile circle.
 * @param {number} MobileCircleOffsetY - Vertical offset for mobile circle.
 * @param {boolean} moveToBack - If true, sends line behind other elements.
 * @param {string} size - Chart size ('sm', 'md', 'lg').
 * @param {boolean} editable - Boolean to make annotation editable
 */
export function addAnnotationLineHorizontal(svgName, width, yValue, thisText, textPosition = "below", xValue, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY, moveToBack, size, editable = false, id) {

  let TextOffsetY, textAnchor, centerWrap;
  const annotationId = id || generateAnnotationId();

  if (!xValue) xValue = 10;

  ({ y: TextOffsetY, anchor: textAnchor, wrap: centerWrap } = getTextPositionOffsets(textPosition, "horizontalLine"));


  svgName
    .append("line")
    //the 0.5 gets line placed exactly
    .attr('x1', 0)
    .attr('x2', width)
    .attr('y1', yValue + 0.5)
    .attr('y2', yValue + 0.5)
    .attr('class', 'annotation annotation-line')
    .filter(function () {
      return moveToBack == true;
    })
    .lower();

  if (mobileText != true || size == "lg") {
    appendWrappedText(svgName, xValue, yValue + TextOffsetY, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      appendBaseMarker(svgName, xValue, yValue, annotationId)

      // Make text clickable to open modal
      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit horizontal line annotation",
            currentText: thisText,
            currentWrapWidth: wrapWidth,
            currentPosition: textPosition,
            showPosition: true,
            positionOptions: ["above", "below"],
            onApply: function (newValues) {
              thisText = newValues.text;
              textPosition = newValues.position;
              wrapWidth = newValues.wrapWidth;

              ({ y: TextOffsetY, anchor: textAnchor, wrap: centerWrap } = getTextPositionOffsets(textPosition, "horizontalLine"));

              const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

              allAnnotations[annotationIndex] = {
                ...allAnnotations[annotationIndex],
                label: thisText,
                text: {
                  ...allAnnotations[annotationIndex].text,
                  wrapWidth: wrapWidth,
                },
                position: {
                  ...allAnnotations[annotationIndex].position,
                  text: textPosition
                }
              };

              // Update the text
              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .attr('y', yValue + TextOffsetY)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
            }
          });
        });
    }
  } else {
    annotationMobileAlternative(
      svgName,
      xValue,
      yValue,
      0, // TextOffsetX - no horizontal offset needed for horizontal line
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

/**
 * Draws a shaded rectangular range vertically between two x-values, with optional text annotation.
 * @param {Object} svgName - D3 SVG selection.
 * @param {number} height - Height of the range.
 * @param {number} xValue - Start X-coordinate of range.
 * @param {number} xEndValue - End X-coordinate of range.
 * @param {string} thisText - Annotation text.
 * @param {string} textPosition - 'left' or 'right' text alignment.
 * @param {string} textPosition2 - 'inside' or 'outside' placement relative to range.
 * @param {number} [yValue=10] - Y-coordinate for text.
 * @param {number} wrapWidth - Width for text wrapping.
 * @param {boolean} mobileText - Use mobile annotation alternative if true.
 * @param {string} mobileTextLetter - Identifier for mobile text version.
 * @param {number} MobileCircleOffsetX - Horizontal offset for mobile circle.
 * @param {number} MobileCircleOffsetY - Vertical offset for mobile circle.
 * @param {string} size - Chart size ('sm', 'md', 'lg').
 */
export function addAnnotationRangeVertical(svgName, height, xValue, xEndValue, thisText, textPosition = "left", textPosition2 = "inside", yValue = 10, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY, size, editable = false, id) {

  const annotationId = id || generateAnnotationId();

  const textStarts = { start: xValue, end: xEndValue }

  let { x: TextOffsetX, anchor: textAnchor, wrap: centerWrap, start: thisTextStart } = getTextPositionOffsetsForRange(textPosition, textPosition2, 'vertical');
  let textStart = textStarts[thisTextStart];


  svgName.append('rect')
    .attr('x', xValue)
    .attr('width', xEndValue - xValue)
    .attr('y', 0)
    .attr('height', height)
    .attr('class', `annotation annotation-range ${annotationId}`)
    //moves range rectangle behind other elements
    .lower();

  if (mobileText != true || size == "lg") {

    appendWrappedText(svgName, textStart + TextOffsetX, yValue, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      appendBaseMarker(svgName, xValue, yValue, annotationId)

      const tailHandle = svgName.append("circle")
        .attr("class", `annotation annotation-handle tail-handle ${annotationId}`)
        .attr("cx", xEndValue)
        .attr("cy", yValue)
        .attr("r", 3)
        .style("fill", "green")
        .style("stroke", "darkgreen")
      // .attr("r", 5)
      // .style("fill", "blue")
      // .style("cursor", "move")
      // .call(d3.drag()
      //   .on("drag", function (event) {
      //     xEndValue = event.x;
      //     updateVerticalRange();
      //   })
      // );

      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit horizontal range annotation",
            currentText: thisText,
            currentPosition: [textPosition, textPosition2],
            currentWrapWidth: wrapWidth,
            showPosition: true,
            positionOptions: [["left", "right"], ["inside", "outside"]],
            onApply: function (newValues) {
              thisText = newValues.text;
              [textPosition, textPosition2] = newValues.position;
              wrapWidth = newValues.wrapWidth;

              ({ x: TextOffsetX, anchor: textAnchor, wrap: centerWrap, start: thisTextStart } = getTextPositionOffsetsForRange(textPosition, textPosition2, 'vertical'));
              textStart = textStarts[thisTextStart];

              updateVerticalRange()

              // Update the text
              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .attr('x', textStart + TextOffsetX)
                .attr('y', yValue)
                .attr('text-anchor', textAnchor)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
            }
          });
        });

      function updateVerticalRange() {
        svgName.select('rect')
          .attr('width', xEndValue - xValue)

        svgName.select(`.tail-handle.${annotationId}`)
          .attr('cx', xEndValue)

        const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

        allAnnotations[annotationIndex] = {
          ...allAnnotations[annotationIndex],
          label: thisText,
          text: {
            ...allAnnotations[annotationIndex].text,
            wrapWidth: wrapWidth,
          },
          line: {
            ...allAnnotations[annotationIndex].line,
            endX: xEndValue
          },
          position: {
            ...allAnnotations[annotationIndex].position,
            text: textPosition,
            enclosure: textPosition2
          }
        };
      }
    }

  }
  else {
    annotationMobileAlternative(
      svgName,
      xValue,
      yValue,
      TextOffsetX,
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

/**
 * Draws a shaded horizontal range between two y-values, with optional text annotation.
 * @param {Object} svgName - D3 SVG selection.
 * @param {number} width - Width of the range.
 * @param {number} yValue - Start Y-coordinate of range.
 * @param {number} yEndValue - End Y-coordinate of range.
 * @param {string} thisText - Annotation text.
 * @param {string} textPosition - 'above' or 'below' for text alignment.
 * @param {string} textPosition2 - 'inside' or 'outside' placement relative to range.
 * @param {number} [xValue=10] - X-coordinate for text.
 * @param {number} wrapWidth - Width for text wrapping.
 * @param {boolean} mobileText - Use mobile annotation alternative if true.
 * @param {string} mobileTextLetter - Identifier for mobile text version.
 * @param {number} MobileCircleOffsetX - Horizontal offset for mobile circle.
 * @param {number} MobileCircleOffsetY - Vertical offset for mobile circle.
 * @param {string} size - Chart size ('sm', 'md', 'lg').
 */
export function addAnnotationRangeHorizontal(svgName, width, yValue, yEndValue, thisText, textPosition = 'above', textPosition2 = 'inside', xValue, wrapWidth, mobileText, mobileTextLetter, MobileCircleOffsetX, MobileCircleOffsetY = 10, size, editable = false, id) {

  // let TextOffsetY, textAnchor, centerWrap, textStart;
  const annotationId = id || generateAnnotationId();

  if (!xValue) xValue = 10;

  const topY = Math.min(yValue, yEndValue);
  const bottomY = Math.max(yValue, yEndValue);
  const textStarts = { top: topY, bottom: bottomY }

  let { y: TextOffsetY, anchor: textAnchor, wrap: centerWrap, start: thisTextStart } = getTextPositionOffsetsForRange(textPosition, textPosition2, 'horizontal')
  const textStart = textStarts[thisTextStart]

  svgName.append('rect')
    .attr('x', 0)
    .attr('width', width)
    .attr('y', topY)
    .attr('height', Math.abs(yEndValue - yValue))
    .attr('class', `annotation annotation-range ${annotationId}`)
    .lower()

  if (mobileText != true || size == "lg") {
    appendWrappedText(svgName, xValue, textStart + TextOffsetY, thisText, annotationId, textAnchor, wrapWidth, centerWrap)

    if (editable) {
      appendBaseMarker(svgName, xValue, yValue, annotationId)

      const tailHandle = svgName.append("circle")
        .attr("class", `annotation annotation-handle tail-handle ${annotationId}`)
        .attr("cx", xValue)
        .attr("cy", yEndValue)
        .attr("r", 3)
        .style("fill", "green")
        .style("stroke", "darkgreen")
      // .style("cursor", "move")
      // .call(d3.drag()
      //   .on("drag", function (event) {
      //     yEndValue = event.y;
      //     updateHorizontalRange();
      //   })
      // );

      svgName.select(`.annotation-text.${annotationId}`)
        .style("cursor", "pointer")
        .on("click", function (event) {
          event.stopPropagation();
          openAnnotationModal({
            title: "Edit horizontal range annotation",
            currentText: thisText,
            currentPosition: [textPosition, textPosition2],
            currentWrapWidth: wrapWidth,
            showPosition: true,
            positionOptions: [["above", "below"], ["inside", "outside"]],
            onApply: function (newValues) {
              thisText = newValues.text;
              [textPosition, textPosition2] = newValues.position;
              wrapWidth = newValues.wrapWidth;

              ({ y: TextOffsetY, anchor: textAnchor, wrap: centerWrap, start: thisTextStart } = getTextPositionOffsetsForRange(textPosition, textPosition2, 'horizontal'))
              const textStart = textStarts[thisTextStart]

              updateHorizontalRange()

              // Update the text
              svgName.select(`.annotation-text.${annotationId}`)
                .text(thisText)
                .attr('x', xValue)
                .attr('y', textStart + TextOffsetY)
                .attr('text-anchor', textAnchor)
                .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
            }
          });
        });

      function updateHorizontalRange() {

        svgName.select('rect')
          .attr('y', Math.min(yValue, yEndValue))
          .attr('height', Math.abs(yEndValue - yValue))

        svgName.select(`.tail-handle.${annotationId}`)
          .attr('cy', yEndValue)

        const annotationIndex = allAnnotations.findIndex(item => item.id === annotationId);

        allAnnotations[annotationIndex] = {
          ...allAnnotations[annotationIndex],
          label: thisText,
          text: {
            ...allAnnotations[annotationIndex].text,
            wrapWidth: wrapWidth,
          },
          line: {
            ...allAnnotations[annotationIndex].line,
            endY: yEndValue
          },
          position: {
            ...allAnnotations[annotationIndex].position,
            alignment: textPosition,
            enclosure: textPosition2
          }
        };
      }
    }

  }
  else {
    annotationMobileAlternative(
      svgName,
      xValue,
      textStart,
      0, // TextOffsetX - no horizontal offset needed
      MobileCircleOffsetX,
      MobileCircleOffsetY,
      mobileTextLetter,
      wrapWidth,
      thisText,
      wrap2,
      centerWrap
    );
  }
}

/**
 * Simplified annotation function for common use cases
 * @param {Object} svg - D3 SVG selection
 * @param {string} type - Annotation type
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 * @param {string} label - Annotation text
 * @param {Object} [options={}] - Additional options
 */
export function addSimpleAnnotation(svg, type, x, y, label, options = {}) {
  return addAnnotation({
    svg,
    type,
    x,
    y,
    label,
    ...options
  });
}

/**
 * Universal annotation function that handles all types of annotations
 * @param {Object} config - Configuration object with all annotation parameters
 * @param {Object} config.svg - D3 SVG selection
 * @param {string} config.type - Type: 'arrow', 'text', 'line-vertical', 'line-horizontal', 'range-vertical', 'range-horizontal', 'direction-arrow', 'elbow-arrow'
 * @param {number} config.x - Primary X coordinate
 * @param {number} config.y - Primary Y coordinate 
 * @param {string} config.label - Annotation text
 * @param {Object} [config.position] - Position settings
 * @param {string} [config.position.text] - Text position: 'above', 'below', 'left', 'right', 'center', 'start', 'end'
 * @param {string} [config.position.anchor] - Anchor for arrows: 'start', 'end'
 * @param {string} [config.position.alignment] - Alignment for direction arrows: 'above', 'below', 'left', 'right'
 * @param {string} [config.position.inside] - For ranges: 'inside', 'outside'
 * @param {Object} [config.arrow] - Arrow-specific settings
 * @param {number} [config.arrow.offsetX] - Arrow X offset
 * @param {number} [config.arrow.offsetY] - Arrow Y offset
 * @param {number} [config.arrow.lengthX] - Arrow X length
 * @param {number} [config.arrow.lengthY] - Arrow Y length
 * @param {string} [config.arrow.curve] - Curve direction: 'left', 'right'
 * @param {string} [config.arrow.direction] - Direction arrow: 'up', 'down', 'left', 'right'
 * @param {Object} [config.line] - Line/range settings
 * @param {number} [config.line.width] - Width for horizontal lines/ranges
 * @param {number} [config.line.height] - Height for vertical lines/ranges
 * @param {number} [config.line.endX] - End X for vertical ranges
 * @param {number} [config.line.endY] - End Y for horizontal ranges
 * @param {boolean} [config.line.moveToBack] - Move line behind other elements
 * @param {Object} [config.text] - Text settings
 * @param {number} [config.text.wrapWidth] - Text wrap width
 * @param {string} [config.text.verticalAlign] - Vertical alignment: 'top', 'middle', 'bottom' for Elbow and Direction arrows.
 * @param {Object} [config.mobile] - Mobile settings
 * @param {boolean} [config.mobile.enabled] - Use mobile alternative
 * @param {string|number} [config.mobile.letter] - Mobile text letter
 * @param {number} [config.mobile.circleOffsetX] - Mobile circle X offset
 * @param {number} [config.mobile.circleOffsetY] - Mobile circle Y offset
 * @param {Object} [config.style] - Style settings
 * @param {string} [config.style.color] - Arrow/line color
 * @param {string} [config.style.size] - Chart size: 'sm', 'md', 'lg'
 * @param {string} [config.editable] - Boolean to be able to edit the annotation
 */
export function addAnnotation(config) {
  const {
    svg,
    type,
    x,
    y,
    label = '',
    position = {},
    arrow = {},
    line = {},
    text = {},
    mobile = {},
    style = {},
    editable = false,
    id = null
  } = config;

  // Default values
  const defaults = {
    position: {
      text: 'right',
      anchor: 'end',
      alignment: 'above',
      enclosure: 'outside'
    },
    arrow: {
      offsetX: 0,
      offsetY: 0,
      lengthX: 0,
      lengthY: 0,
      curve: 'right',
      direction: 'right',
    },
    line: {
      width: 100,
      height: 100,
      moveToBack: false,
      endX: "",
      endY: ""
    },
    text: {
      wrapWidth: 150,
      verticalAlign: 'middle'
    },
    mobile: {
      enabled: false,
      letter: "A",
      circleOffsetX: 0,
      circleOffsetY: 0
    },
    style: {
      color: '#414042',
      size: 'md'
    },
  };

  // Merge with defaults
  const pos = { ...defaults.position, ...position };
  const arr = { ...defaults.arrow, ...arrow };
  const ln = { ...defaults.line, ...line };
  const txt = { ...defaults.text, ...text };
  const mob = { ...defaults.mobile, ...mobile };
  const sty = { ...defaults.style, ...style };

  // Route to appropriate function based on type
  switch (type) {
    case 'arrow':
      return addAnnotationArrow(
        svg, x, y, arr.offsetX, arr.offsetY, arr.lengthX, arr.lengthY,
        arr.curve, label, pos.text, txt.wrapWidth, mob.enabled,
        mob.letter, mob.circleOffsetX, mob.circleOffsetY, sty.size, editable, id
      );

    case 'text':
      return addAnnotationText(
        svg, x, y, arr.offsetX || 0, arr.offsetY || 0, label,
        pos.text === 'left' ? 'end' : pos.text === 'right' ? 'start' : 'middle',
        txt.wrapWidth, mob.enabled, mob.letter, mob.circleOffsetX,
        mob.circleOffsetY, sty.size, editable, id
      );

    case 'line-vertical':
      return addAnnotationLineVertical(
        svg, ln.height, x, label, pos.text, y || 10, txt.wrapWidth,
        mob.enabled, mob.letter, mob.circleOffsetX, mob.circleOffsetY,
        ln.moveToBack, sty.size, editable, id
      );

    case 'line-horizontal':
      return addAnnotationLineHorizontal(
        svg, ln.width, y, label, pos.text, x || 10, txt.wrapWidth,
        mob.enabled, mob.letter, mob.circleOffsetX, mob.circleOffsetY,
        ln.moveToBack, sty.size, editable, id
      );

    case 'range-vertical':
      return addAnnotationRangeVertical(
        svg, ln.height, x, ln.endX, label, pos.text, pos.enclosure,
        y || 10, txt.wrapWidth, mob.enabled, mob.letter,
        mob.circleOffsetX, mob.circleOffsetY, sty.size, editable, id
      );

    case 'range-horizontal':
      return addAnnotationRangeHorizontal(
        svg, ln.width, y, ln.endY, label, pos.alignment, pos.enclosure,
        x || 10, txt.wrapWidth, mob.enabled, mob.letter,
        mob.circleOffsetX, mob.circleOffsetY, sty.size, editable, id
      );

    case 'direction-arrow':
      return addDirectionArrow(
        svg, arr.direction, pos.anchor, x, y, label,
        txt.wrapWidth, txt.verticalAlign, sty.color, editable, id
      );

    default:
      console.warn(`Unknown annotation type: ${type}`);
      return;
  }
}

export function createAnnotationToolbar(wholeSvg, chartContainer, scales, margin, chart_width, chart_height) {
  setupAnnotationToolbar()

  setupArrowhead(chartContainer)

  const annotationsNames = [
    {
      label: "Text",
      name: "text",
      inputsNeeded: [
        { name: "label", default: "Text annotation" }
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-baseline-icon lucide-baseline"><path d="M4 20h16"/><path d="m6 16 6-12 6 12"/><path d="M8 12h8"/></svg>'
    }, {
      label: "Arrow",
      name: "arrow",
      inputsNeeded: [
        { name: "label", default: "Arrow" },
        { name: "arrow", default: { offsetX: 10, offsetY: 10, lengthX: 50, lengthY: 25 } },
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-redo-icon lucide-redo"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>'
    }, {
      label: "Direction arrow",
      name: "direction-arrow",
      inputsNeeded: [
        { name: "arrow", default: { direction: "right" } },
        { name: "position", default: { anchor: "start" } },
        { name: "label", default: "Direction-arrow" },
        { name: "text", default: { verticalAlign: "middle" } }
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-arrow-right-to-line-icon lucide-arrow-right-to-line"><path d="M17 12H3"/><path d="m11 18 6-6-6-6"/><path d="M21 5v14"/></svg>'
    }, {
      label: "Horizontal line",
      name: "line-horizontal",
      inputsNeeded: [
        { name: "label", default: "Horizontal line" },
        { name: "line", default: { width: chart_width } },
        { name: "position", default: { text: "above" } }
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-icon lucide-ellipsis"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>'
    }, {
      label: "Vertical line",
      name: "line-vertical",
      inputsNeeded: [
        { name: "label", default: "Vertical line" },
        { name: "line", default: { height: chart_height } }
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-ellipsis-vertical-icon lucide-ellipsis-vertical"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>'
    }, {
      label: "Horizontal range",
      name: "range-horizontal",
      inputsNeeded: [
        { name: "label", default: "Horizontal range" },
        { name: "line", default: { width: chart_width } },
        { name: "position", default: { alignment: "above", enclosure: "inside" } },
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-gallery-vertical-icon lucide-gallery-vertical"><path d="M3 2h18"/><rect width="18" height="12" x="3" y="6" rx="2"/><path d="M3 22h18"/></svg>'
    },
    {
      label: "Vertical Range",
      name: "range-vertical",
      inputsNeeded: [
        { name: "label", default: "Vertical range" },
        { name: "line", default: { height: chart_height } },
        { name: "position", default: { text: "left", enclosure: "inside" } },
      ],
      icon: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-gallery-horizontal-icon lucide-gallery-horizontal"><path d="M2 3v18"/><rect width="12" height="18" x="6" y="3" rx="2"/><path d="M22 3v18"/></svg>'
    }
  ]

  const fieldset = d3.select("#annotation-toolbar").append("fieldset")

  fieldset.append('legend')
    .text("Select a type of annotation to add")

  const grid = fieldset.append('div').attr('class', 'options-grid')

  const inputs = grid.selectAll('div').data(annotationsNames).enter().append('div')

  inputs.append('input').attr('type', 'radio').attr('id', d => d.name).attr('name', 'annotationTypes').attr('value', d => d.name).property('checked', (d, i) => i == 0 ? true : false).attr('class', 'sr-only')
  const label = inputs.append('label').attr('class', 'option-card').attr('for', d => d.name)
  label.append('span').text(d => d.label)
  label.append('div').attr('class', 'option-icon').html(d => d.icon)

  const annotationControlPanel = d3.select('#annotation-control-panel')
  const annotationList = annotationControlPanel.append("div").attr('id', 'annotationList')

  const button = d3.select("#annotation-toolbar")
    .append("button")
    .attr("id", "clicktoadd")
    .attr('class', 'ons-btn')
    .on("click", function () {
      createClickDataRecorder(wholeSvg, scales, margin, (record) => {
        let selectedValue = d3.select('input[name="annotationTypes"]:checked').property('value');
        const annotationId = generateAnnotationId();
        const typeDefaults = annotationsNames.find(d => d.name === selectedValue);

        const annotationOptions = {
          svg: chartContainer,
          type: selectedValue,
          editable: true,
          x: record.pixel.x,
          y: record.pixel.y,
          ...Object.fromEntries(typeDefaults.inputsNeeded.map(d => [d.name, d.default]))
        };

        if (selectedValue == 'range-horizontal') {
          annotationOptions.line.endY = annotationOptions.y + 50
        } else if (selectedValue == 'range-vertical') {
          annotationOptions.line.endX = annotationOptions.x + 150
        }

        allAnnotations.push({ ...record, ...annotationOptions, line: { ...annotationOptions.line }, id: annotationId });

        renderAnnotationList(allAnnotations)
        renderAllAnnotations(allAnnotations)
      })
    });

  button.append('span').attr('class', 'ons-btn__inner').append('span').attr('class', 'ons-btn__text-link').text("Click to place annotation with mouse")

  function renderAnnotationList(allAnnotations) {
    annotationList.html("")

    allAnnotations.forEach((annotation, index) => {
      const item = annotationList
        .append("div")
        .style("display", "flex")
        .style("justify-content", "space-between")
        .style("align-items", "center")
        .style("padding", "4px")
        .style("border-bottom", "1px solid #ccc");

      // Annotation label
      item.append("span")
        .text(`${String.fromCharCode(65 + index)}: ${annotation.type} @ (${annotation.x | 0}, ${annotation.y | 0})`);

      // Buttons container
      const buttons = item.append("div");

      buttons.append("button")
        .text("Reposition with click")
        .style("margin-right", "5px")
        .on("click", () => repositionWithClickById(annotation.id))

      // Edit button
      buttons.append("button")
        .text("Edit position")
        .style("margin-right", "5px")
        .on("click", () => editAnnotationPosition(annotation.id, item));

      // Remove button
      buttons.append("button")
        .text("Remove annotation")
        .on("click", () => removeAnnotationById(annotation.id));
    })

    const saveButton = annotationList.append("div").style('margin-top', '0.5rem')
      .append("button").attr('class', 'ons-btn')
      .on("click", () => downloadJsonFile(allAnnotations, `annotations-${Date.now()}.json`))

    saveButton.append('span').attr('class', 'ons-btn__inner').append('span').attr('class', 'ons-btn__text-link').text("Save all annotations")
  }

  function repositionWithClickById(id) {
    createClickDataRecorder(wholeSvg, scales, margin, (record) => {
      let thisAnnotation = allAnnotations[allAnnotations.findIndex(item => item.id === id)];
      thisAnnotation.pixel = record.pixel
      thisAnnotation.data = record.data
      thisAnnotation.x = record.pixel.x
      thisAnnotation.y = record.pixel.y
      renderAnnotationList(allAnnotations)
      renderAnnotationById(thisAnnotation.id)
    })
  }

  function renderAnnotationById(id) {
    let thisAnnotation = allAnnotations[allAnnotations.findIndex(item => item.id === id)];
    chartContainer.selectAll(`.${id}`).remove()
    addAnnotation(thisAnnotation, id)
  }

  function editAnnotationPosition(id, item) {
    const index = allAnnotations.findIndex(item => item.id === id)
    const anno = allAnnotations[index]

    const form = item.append("div")
      .attr("class", "edit-position-form")
      .style("border", "1px solid #ccc")
      .style("padding", "5px")
      .style("margin-top", "5px");

    // Data X
    form.append("label").text("Data X: ");
    const dataXInput = form.append("input")
      .property("value", anno.data.x)
      .on("input", function () {
        const val = sensibleNumber(this.value);
        anno.data.x = val;
        anno.pixel.x = val
        anno.x = scales.xScale(val);
        pixelXInput.property("value", anno.x);
      });

    form.append("br");

    // Data Y
    form.append("label").text("Data Y: ");
    const dataYInput = form.append("input")
      .property("value", anno.data.y)
      .on("input", function () {
        const val = sensibleNumber(this.value);
        anno.data.y = val;
        anno.pixel.y = val;
        anno.y = scales.yScale(val);
        pixelYInput.property("value", anno.y);
      });

    form.append("br");

    // Pixel X
    form.append("label").text("Pixel X: ");
    const pixelXInput = form.append("input")
      .property("value", anno.x)
      .on("input", function () {
        const val = sensibleNumber(this.value);
        anno.x = val;
        anno.pixel.x = val;
        anno.data.x = invertScale(scales.xScale, val);
        dataXInput.property("value", anno.data.x);
      });

    form.append("br");

    // Pixel Y
    form.append("label").text("Pixel Y: ");
    const pixelYInput = form.append("input")
      .property("value", anno.y)
      .on("input", function () {
        const val = sensibleNumber(this.value);
        anno.y = val;
        anno.pixel.y = val;
        anno.dataY = invertScale(scales.yScale, val);
        dataYInput.property("value", anno.data.y);
      });

    form.append("br");

    //vertical range, endX
    if (anno.type === 'range-vertical') {
      // Data endX
      form.append("label").text("Data endX: ");
      const dataEndXInput = form.append("input")
        .property("value", invertScale(scales.xScale, anno.line.endX))
        .on("input", function () {
          const val = sensibleNumber(this.value);
          anno.data.endX = val;
          // anno.pixel.endX = val;
          anno.line.endX = scales.xScale(val);
          pixelEndXInput.property("value", anno.line.endX);
        });

      form.append("br");

      // Pixel endX
      form.append("label").text("Pixel endX: ");
      const pixelEndXInput = form.append("input")
        .property("value", anno.line.endX)
        .on("input", function () {
          const val = sensibleNumber(this.value);
          anno.line.endX = val;
          // anno.pixel.endX = val;
          anno.data.endX = invertScale(scales.xScale, val);
          dataEndXInput.property("value", anno.data.endX);
        });

      form.append("br");
    }

    //vertical range, endY
    if (anno.type === 'range-horizontal') {
      form.append("label").text("Data endY: ");
      const dataEndYInput = form.append("input")
        .property("value", invertScale(scales.yScale, anno.line.endY))
        .on("input", function () {
          const val = sensibleNumber(this.value);
          anno.data.endY = val;
          // anno.pixel.endY = val;
          anno.line.endY = scales.yScale(val);
          pixelEndYInput.property("value", anno.line.endY);
        });

      form.append("br");

      form.append("label").text("Pixel endY: ");
      const pixelEndYInput = form.append("input")
        .property("value", anno.line.endY)
        .on("input", function () {
          const val = sensibleNumber(this.value);
          anno.line.endY = val;
          // anno.pixel.endY = val;
          anno.data.endY = invertScale(scales.yScale, val);
          dataEndYInput.property("value", anno.data.endY);
        });

      form.append("br");
    }


    // Save button
    form.append("button")
      .text("Save position")
      .on("click", () => {
        allAnnotations[index] = anno;
        renderAnnotationList(allAnnotations);
        renderAnnotationById(id);
        form.remove();
      });
  }

  function removeAnnotationById(id) {
    chartContainer.selectAll(`.${id}`).remove()
    const index = allAnnotations.findIndex(item => item.id === id);
    if (index > -1) {
      allAnnotations.splice(index, 1);
    }
    renderAnnotationList(allAnnotations)
  }

  function renderAllAnnotations(allAnnotations) {
    // remove all annotations
    wholeSvg.selectAll(".annotation").remove()
    allAnnotations.forEach(anno => addAnnotation(anno, anno.id))
  }

  // if a string, leave as a string, if a number, make it a number
  function sensibleNumber(value) {
    const parsedValue = parseFloat(value);
    if (!isNaN(parsedValue) && isFinite(parsedValue)) {
      return parsedValue;
    }
    return value;
  }

  function downloadJsonFile(array, filename = 'data.json') {
    // Step 1: Convert the array to a JSON string
    const jsonString = JSON.stringify(array, null, 2);

    // Step 2: Create a downloadable file
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

}

function createClickDataRecorder(svgContainer, scales, margin, callback) {
  const { xScale, yScale } = scales;
  svgContainer.style("cursor", "crosshair");


  svgContainer.on('click', function (event) {
    const [x, y] = d3.pointer(event, this);

    const xDataValue = invertScale(xScale, x - margin.left)
    const yDataValue = invertScale(yScale, y - margin.top)

    const dataRecord = { timestamp: new Date(), pixel: { x: x - margin.left, y: y - margin.top }, data: { x: xDataValue, y: yDataValue } }

    if (callback && typeof callback === 'function') {
      callback(dataRecord);
    }
    svgContainer.style("cursor", null);
    svgContainer.on('click', null);
  })
  return
}

function invertScale(scale, pixel) {
  if (typeof scale.invert === "function") {
    // Continuous scales (linear, time, log, etc.)
    return scale.invert(pixel);
  } else if (scale.bandwidth) {
    // Band scale: find the closest category
    const domain = scale.domain();
    const range = domain.map(d => {
      const center = scale(d) + scale.bandwidth() / 2;
      return { value: d, center };
    });
    let closest = domain[0];
    let minDist = Infinity;
    for (const { value, center } of range) {
      const dist = Math.abs(center - pixel);
      if (dist < minDist) {
        minDist = dist;
        closest = value;
      }
    }
    return closest;
  } else {
    throw new Error("Unsupported scale type");
  }
}

function indexToLetter(i) {
  // 0 → A, 1 → B, ... 25 → Z, 26 → AA, 27 → AB, etc.
  let s = "";
  i = Math.floor(i);

  while (i >= 0) {
    s = String.fromCharCode((i % 26) + 65) + s;
    i = Math.floor(i / 26) - 1;
  }

  return s;
}


/**
* Loads a JSON file from a given path and returns the parsed data.
*
* @param {string} filePath - The path to the JSON file.
* @param {string} svgForChart - the svg g element for the chart
* @returns {Promise<any>} A promise that resolves with the parsed JSON data.
*/
export async function loadAnnotationsFromJson(filePath, svgForChart, scales, isMobile = false) {
  try {
    const response = await d3.json(filePath);

    // convert 0→A, 1→B, etc.
    function indexToLetter(i) {
      return String.fromCharCode(65 + i);
    }

    let mobileAnnotationsCounter = 0;

    setupMobileAnnotations();
    removeAllAnnotations();

    for (let anno of response) {
      if (anno.type !== 'direction-arrow') {
        anno.mobile = { 
          enabled: isMobile, 
          letter: indexToLetter(mobileAnnotationsCounter)
        };
        mobileAnnotationsCounter += 1;
      } else {
        anno.mobile = {};
      }

      anno.x = scales.xScale(anno.data.x)
      anno.y = scales.yScale(anno.data.y)

      if (anno.type == 'range-vertical' && anno.data.endX) {
        anno.line.endX = scales.xScale(anno.data.endX)
      }

      if (anno.type == 'range-horizontal' && anno.data.endY) {
        anno.line.endY = scales.yScale(anno.data.endY)
      }

      anno.svg = svgForChart;
      anno.editable = false;

      addAnnotation(anno);
    }

    return response;

  } catch (error) {
    console.error("Failed to load JSON file:", error);
    throw error;
  }
}

function removeAllAnnotations() {
  d3.selectAll('.annotation').remove()
}

//End annotations

export function addElbowArrow(svgName,
  startX, startY,
  endX, endY,
  bendDirection, // 'horizontal-first' or 'vertical-first'
  arrowAnchor, // 'start' or 'end' - where the arrowhead appears
  thisText,
  wrapWidth,
  textAdjustY = 0,
  wrapVerticalAlign = "middle",
  arrowColour = "#414042",
  textAlignment = "center", editable = false) { // 'start', 'center', 'end' - where text appears on the line

  let centerWrap, arrowPadding, textAnchor, TextOffsetX, textPadding, TextOffsetY, TextOffsetAdjustY, arrowFillColour;
  const annotationId = `annotation-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

  let bendX, bendY, pathString, textX, textY;

  centerWrap = wrapVerticalAlign;
  arrowPadding = 5;
  textAnchor = 'middle';
  TextOffsetX = 0;
  textPadding = 5;
  TextOffsetY = 5;
  TextOffsetAdjustY = textAdjustY;
  arrowFillColour = arrowColour;

  // Calculate bend point based on bend direction
  if (bendDirection === 'horizontal-first') {
    bendX = endX;
    bendY = startY;
  } else { // vertical-first
    bendX = startX;
    bendY = endY;
  }

  // Determine arrow direction and create arrowhead coordinates
  let arrowSize = 6;
  let arrowX, arrowY, finalDirection;

  if (arrowAnchor === 'end') {
    arrowX = endX;
    arrowY = endY;
    if (bendDirection === 'horizontal-first') {
      // Final segment is vertical: from bendPoint to end
      finalDirection = endY > bendY ? 'down' : 'up';
    } else {
      // Final segment is horizontal: from bendPoint to end
      finalDirection = endX > bendX ? 'right' : 'left';
    }
  } else {
    arrowX = startX;
    arrowY = startY;
    if (bendDirection === 'vertical-first') {
      // First segment is vertical: from start to bendPoint
      // Arrow points opposite to segment direction
      finalDirection = bendY > startY ? 'up' : 'down';
    } else {
      // First segment is horizontal: from start to bendPoint
      // Arrow points opposite to segment direction
      finalDirection = bendX > startX ? 'left' : 'right';
    }
  }

  // Create arrowhead points based on direction
  let arrowPoint1X, arrowPoint1Y, arrowPoint2X, arrowPoint2Y;

  if (finalDirection === 'up') {
    arrowPoint1X = arrowX - arrowSize;
    arrowPoint1Y = arrowY + arrowSize;
    arrowPoint2X = arrowX + arrowSize;
    arrowPoint2Y = arrowY + arrowSize;
  } else if (finalDirection === 'down') {
    arrowPoint1X = arrowX - arrowSize;
    arrowPoint1Y = arrowY - arrowSize;
    arrowPoint2X = arrowX + arrowSize;
    arrowPoint2Y = arrowY - arrowSize;
  } else if (finalDirection === 'left') {
    arrowPoint1X = arrowX + arrowSize;
    arrowPoint1Y = arrowY - arrowSize;
    arrowPoint2X = arrowX + arrowSize;
    arrowPoint2Y = arrowY + arrowSize;
  } else { // right
    arrowPoint1X = arrowX - arrowSize;
    arrowPoint1Y = arrowY - arrowSize;
    arrowPoint2X = arrowX - arrowSize;
    arrowPoint2Y = arrowY + arrowSize;
  }

  // Create the complete path with elbow and arrowhead
  pathString = `M${startX},${startY} L${bendX},${bendY} L${endX},${endY} M${arrowX},${arrowY} L${arrowPoint1X},${arrowPoint1Y} M${arrowX},${arrowY} L${arrowPoint2X},${arrowPoint2Y}`;

  // Calculate text position based on textAlignment
  if (textAlignment === 'start') {
    textX = startX;
    textY = startY;
  } else if (textAlignment === 'end') {
    textX = endX;
    textY = endY;
  } else { // center - position at the bend point
    textX = bendX;
    textY = bendY;
  }

  // Adjust text anchor based on line direction at text position
  if (textAlignment === 'center') {
    textAnchor = 'middle';
    TextOffsetX = 0;
    TextOffsetY = -textPadding;
  } else if (textAlignment === 'start') {
    if (bendDirection === 'horizontal-first') {
      textAnchor = endX > startX ? 'start' : 'end';
      TextOffsetX = endX > startX ? textPadding : -textPadding;
    } else {
      textAnchor = 'middle';
      TextOffsetX = 0;
      TextOffsetY = endY > startY ? textPadding : -textPadding;
    }
  } else { // end
    if (bendDirection === 'horizontal-first') {
      textAnchor = 'middle';
      TextOffsetX = 0;
      TextOffsetY = endY > bendY ? textPadding : -textPadding;
    } else {
      textAnchor = endX > bendX ? 'start' : 'end';
      TextOffsetX = endX > bendX ? textPadding : -textPadding;
    }
  }

  // Draw the complete elbow path with arrowhead
  svgName.append('path')
    .attr("d", pathString)
    .attr("class", `elbow-arrow ${annotationId}`)
    .attr("stroke", arrowFillColour)
    .attr("fill", "none")
    .attr("stroke-width", 1.5);

  // Add text
  if (thisText) {
    svgName.append('text')
      .attr('x', textX + TextOffsetX)
      .attr('y', textY + TextOffsetY + TextOffsetAdjustY)
      .attr('class', `annotation-text ${annotationId}`)
      .text(thisText)
      .attr('text-anchor', textAnchor)
      .call(wrap2, wrapWidth, 0.35, 1.1, 1, true, centerWrap);
  }
}

// Voronoi functions
/**
 * Creates an interactive Voronoi/Delaunay overlay for scatter plots,
 * enabling mouse and keyboard interaction with tooltips.
 * @param {Object} params
 * @param {Object} params.svgContainer - D3 SVG selection.
 * @param {Array} params.data - Data points [{xvalue, yvalue, group, name}].
 * @param {number} params.chartWidth - Chart width in pixels.
 * @param {number} params.height - Chart height in pixels.
 * @param {function} params.xScale - D3 x-axis scale.
 * @param {function} params.yScale - D3 y-axis scale.
 * @param {Object} [params.tooltipConfig] - Optional tooltip settings.
 * @param {*} params.shape - Shape function for points.
 * @param {function} param.sizeScale - D3 size scale
 * @param {string} param.sizeField - column name in the data for size
 * @param {function} param.getSymbolSize - function to return size of symbol given data
 * @param {number} [params.radius=30] - Interaction radius in pixels.
 * @param {Object} params.margin - Chart margins {top, right, bottom, left}.
 * @returns {Object} Methods for managing overlay: cleanup(), highlightPoint(), clearHighlight().
 */
export function createDelaunayOverlay({
  svgContainer,
  data,
  chartWidth,
  height,
  xScale,
  yScale,
  tooltipConfig = {},
  shape,
  sizeScale,
  sizeField,
  getSymbolSize,
  highlightFillColour = "none",
  radius = 30,
  margin,
  multiHighlight = false,
}) {
  const config = createTooltipConfig(tooltipConfig, margin, sizeScale, sizeField);
  const delaunay = createDelaunayTriangulation(data, xScale, yScale);
  const tooltip = createTooltip(config);
  const state = createInteractionState();
  const instructionMessage =
    "Use the arrow keys to move through the different areas";
  const instruction = createKeyboardInstruction();

  setupSVGForKeyboardNavigation(svgContainer);
  const overlay = createInteractionOverlay(svgContainer, chartWidth, height);

  // Setup all event handlers
  setupMouseHandlers(
    overlay,
    delaunay,
    data,
    xScale,
    yScale,
    tooltip,
    config,
    state,
    shape,
    getSymbolSize,
    sizeScale,
    radius,
    svgContainer,
    multiHighlight,
    instruction,
    instructionMessage,
    highlightFillColour
  );
  setupKeyboardHandlers(
    svgContainer,
    data,
    xScale,
    yScale,
    tooltip,
    config,
    state,
    shape,
    getSymbolSize,
    sizeScale,
    instruction,
    instructionMessage,
    highlightFillColour
  );

  return {
    cleanup: createCleanupFunction(
      tooltip,
      overlay,
      svgContainer,
      state,
      instruction
    ),
    highlightPoint: (pointIndex) =>
      highlightPointByIndex(
        pointIndex,
        data,
        svgContainer,
        xScale,
        yScale,
        tooltip,
        config,
        state,
        shape,
        getSymbolSize,
        sizeScale,
        highlightFillColour
      ),
    clearHighlight: () =>
      clearHighlightAndDropdownMode(tooltip, svgContainer, state),
    highlightAll: (pointIndex) => {
      if (pointIndex >= 0 && pointIndex < data.length) {
        const point = data[pointIndex];
        updateHighlightAll(svgContainer, point, state, true, highlightFillColour);
      }
    },
  };
}

// Create tooltip configuration with defaults
function createTooltipConfig(tooltipConfig, margin, sizeScale, sizeField) {
  const defaultConfig = {
    xValueFormat: d3.format(".2f"),
    yValueFormat: d3.format(".2f"),
    sizeValueFormat: d3.format(".1f"),
    xLabel: "X",
    yLabel: "Y",
    sizeLabel: "Size",
    groupLabel: "Group",
    showXValue: true,
    showYValue: true,
    showGroup: sizeScale ? false : true,
    showSize: sizeScale ? true : false,
    sizeField: sizeField || null,
    backgroundColor: "#F5F5F6",
    textColor: "#222222",
    borderRadius: "4px",
    padding: "8px 12px 10px 12px",
    fontSize: "14px",
    width: "200px",
    offset: { x: 10, y: -10 },
    margin: margin || { top: 0, bottom: 0, left: 0, right: 0 },
  };

  return { ...defaultConfig, ...tooltipConfig };
}

// Create Delaunay triangulation
function createDelaunayTriangulation(data, xScale, yScale) {
  return d3.Delaunay.from(
    data,
    (d) => xScale(d.xvalue),
    (d) => yScale(d.yvalue)
  );
}

// Create tooltip element
function createTooltip(config) {
  return d3
    .select("#graphic")
    .append("div")
    .attr("class", "scatter-tooltip")
    .style("position", "absolute")
    .style("visibility", "hidden")
    .style("background-color", config.backgroundColor)
    .style("color", config.textColor)
    .style("border-radius", config.borderRadius)
    .style("padding", config.padding)
    .style("font-size", config.fontSize)
    .style("width", config.width)
    .style("word-wrap", "break-word")
    .style("white-space", "normal")
    .style("pointer-events", "none")
    .style("z-index", "1")
    .style("box-shadow", "box-shadow: 0 0 4px 1px rgba(136, 136, 136, 0.25)");
}

// Create interaction state object
function createInteractionState() {
  return {
    currentHighlight: null,
    keyboardIndex: 0,
    isKeyboardMode: false,
    isDropdownMode: false,
    lastInteraction: null,
  };
}

function createKeyboardInstruction() {
  const graphicNode = d3.select("#graphic").node();
  if (!graphicNode) return null;

  const parent = d3.select(graphicNode.parentNode);
  const existing = parent.select(".chart-keyboard-instruction");

  if (!existing.empty()) {
    existing.style("visibility", "hidden").text("");
    return existing;
  }

  return parent
    .insert("div", () => graphicNode.nextSibling)
    .attr("class", "chart-keyboard-instruction")
    .attr("role", "status")
    .attr("aria-live", "polite")
    .attr("aria-atomic", "true")
    .style("visibility", "hidden")
    .text("");
}

function showKeyboardInstruction(instruction, message) {
  if (!instruction) return;
  instruction.style("visibility", "visible").text(message);
}

function hideKeyboardInstruction(instruction) {
  if (!instruction) return;
  instruction.style("visibility", "hidden").text("");
}

// Setup SVG for keyboard navigation
function setupSVGForKeyboardNavigation(svgContainer) {
  const svgElement = svgContainer.node().parentNode;
  d3.select(svgElement).attr("tabindex", 0).style("outline", "none");
}

// Create invisible overlay for mouse events
function createInteractionOverlay(svgContainer, chartWidth, height) {
  return svgContainer
    .append("rect")
    .attr("class", "delaunay-overlay")
    .attr("width", chartWidth)
    .attr("height", height)
    .attr("fill", "transparent");
}

// Setup mouse event handlers
function setupMouseHandlers(
  overlay,
  delaunay,
  data,
  xScale,
  yScale,
  tooltip,
  config,
  state,
  shape,
  getSymbolSize,
  sizeScale,
  radius,
  svgContainer,
  multiHighlight,
  instruction,
  instructionMessage,
  highlightFillColour
) {
  function handlePointerSelection(event, resetHighlight) {
    const [mouseX, mouseY] = d3.pointer(event, overlay.node());
    const nearestIndex = delaunay.find(mouseX, mouseY);
    const nearestPoint = data[nearestIndex];

    const distance = Math.hypot(
      mouseX - xScale(nearestPoint.xvalue),
      mouseY - yScale(nearestPoint.yvalue)
    );

    if (distance > radius) {
      if (resetHighlight) {
        hideTooltipAndHighlight(tooltip, svgContainer, state);
      }
      return;
    }

    if (state.currentHighlight !== nearestIndex) {
      state.currentHighlight = nearestIndex;
      multiHighlight
        ? updateHighlightAll(svgContainer, nearestPoint, state, false, highlightFillColour)
        : updateHighlight(
          svgContainer,
          nearestPoint,
          xScale,
          yScale,
          shape,
          getSymbolSize,
          sizeScale,
          highlightFillColour
        );
      updateTooltip(tooltip, nearestPoint, config);
    }

    positionTooltip(
      tooltip,
      svgContainer,
      xScale(nearestPoint.xvalue),
      yScale(nearestPoint.yvalue),
      config
    );
  }

  overlay.on("mousemove", function (event) {
    if (state.isKeyboardMode || state.isDropdownMode) return;
    handlePointerSelection(event, true);
  });

  overlay.on("pointerdown", function (event) {
    state.lastInteraction = "pointer";
    state.isKeyboardMode = false;
    hideKeyboardInstruction(instruction);

    if (state.isDropdownMode) return;
    handlePointerSelection(event, true);
  });

  overlay.on("mouseleave", function () {
    if (!state.isDropdownMode) {
      hideTooltipAndHighlight(tooltip, svgContainer, state);
    }
  });
}

// Setup keyboard event handlers
function setupKeyboardHandlers(
  svgContainer,
  data,
  xScale,
  yScale,
  tooltip,
  config,
  state,
  shape,
  getSymbolSize,
  sizeScale,
  instruction,
  instructionMessage,
  highlightFillColour
) {
  const svgElement = svgContainer.node().parentNode;

  d3.select(svgElement).on("keydown", function (event) {
    if (state.isDropdownMode) return; // Disable keyboard navigation in dropdown mode

    if (event.key !== "Tab") {
      event.preventDefault();
    }
    state.isKeyboardMode = true;
    state.lastInteraction = "keyboard";
    showKeyboardInstruction(instruction, instructionMessage);

    const totalPoints = data.length;

    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        state.keyboardIndex = (state.keyboardIndex + 1) % totalPoints;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        state.keyboardIndex =
          (state.keyboardIndex - 1 + totalPoints) % totalPoints;
        break;
      case "Home":
        state.keyboardIndex = 0;
        break;
      case "End":
        state.keyboardIndex = totalPoints - 1;
        break;
      case "Escape":
        hideTooltipAndHighlight(tooltip, svgContainer, state);
        state.isKeyboardMode = false;
        hideKeyboardInstruction(instruction);
        return;
      case "Tab":
        hideTooltipAndHighlight(tooltip, svgContainer, state);
        state.isKeyboardMode = false;
        hideKeyboardInstruction(instruction);
        return; // Don't prevent default, allow normal tab navigation
      default:
        return;
    }

    handleKeyboardNavigation(
      svgContainer,
      data,
      xScale,
      yScale,
      tooltip,
      config,
      state,
      shape,
      getSymbolSize,
      sizeScale,
      highlightFillColour
    );
  });

  d3.select(svgElement).on("focus", function () {
    if (state.lastInteraction === "pointer") {
      state.lastInteraction = null;
      hideKeyboardInstruction(instruction);
      return;
    }

    if (!state.isKeyboardMode && data.length > 0) {
      state.keyboardIndex = 0;
      state.isKeyboardMode = true;
      state.lastInteraction = "keyboard";
      showKeyboardInstruction(instruction, instructionMessage);
      handleKeyboardNavigation(
        svgContainer,
        data,
        xScale,
        yScale,
        tooltip,
        config,
        state,
        shape,
        getSymbolSize,
        sizeScale,
        highlightFillColour
      );
    }
  });

  d3.select(svgElement).on("blur", function () {
    if (state.isKeyboardMode) {
      hideTooltipAndHighlight(tooltip, svgContainer, state);
      state.isKeyboardMode = false;
      hideKeyboardInstruction(instruction);
    }
  });

  d3.select(svgElement).on("pointerdown", function () {
    state.lastInteraction = "pointer";
    state.isKeyboardMode = false;
    hideKeyboardInstruction(instruction);
  });
}

// Handle keyboard navigation updates
function handleKeyboardNavigation(
  svgContainer,
  data,
  xScale,
  yScale,
  tooltip,
  config,
  state,
  shape,
  getSymbolSize,
  sizeScale,
  highlightFillColour
) {
  const selectedPoint = data[state.keyboardIndex];
  state.currentHighlight = state.keyboardIndex;

  updateHighlight(
    svgContainer,
    selectedPoint,
    xScale,
    yScale,
    shape,
    getSymbolSize,
    sizeScale,
    highlightFillColour
  );
  updateTooltip(tooltip, selectedPoint, config);
  positionTooltip(
    tooltip,
    svgContainer,
    xScale(selectedPoint.xvalue),
    yScale(selectedPoint.yvalue),
    config
  );
}

// Update point highlight
function updateHighlight(
  svgContainer,
  point,
  xScale,
  yScale,
  shape,
  getSymbolSize,
  sizeScale,
  highlightFillColour
) {
  svgContainer.selectAll(".point-highlight").remove();

  const symbolSize = getSymbolSize(point);
  svgContainer
    .append("path")
    .attr("class", "point-highlight")
    .attr("d", () => {
      if (sizeScale) {
        return d3
          .symbol()
          .type(d3.symbolCircle)
          .size(symbolSize + 50)();
      }

      switch (shape(point.group)) {
        case "circle":
          return d3
            .symbol()
            .type(d3.symbolCircle)
            .size(symbolSize + 50)();
        case "square":
          return d3
            .symbol()
            .type(d3.symbolSquare)
            .size(symbolSize + 50)();
        case "triangle":
          return d3
            .symbol()
            .type(d3.symbolTriangle)
            .size(symbolSize + 50)();
        case "diamond":
          return diamondShape((symbolSize + 50) / 10);
        default:
          return d3
            .symbol()
            .type(d3.symbolCircle)
            .size(symbolSize + 50)();
      }
    })
    .attr(
      "transform",
      `translate(${xScale(point.xvalue)},${yScale(point.yvalue)})`
    )
    .attr("fill", highlightFillColour || "none")
    .attr("stroke", "#222")
    .attr("stroke-width", 2)
    .style("pointer-events", "none");

    // Add a black outline on top of the orange and white shape
      svgContainer
        .append("path")
        .attr("class", "point-highlight")
        .attr("d", () => {
          if (sizeScale) {
            return d3
              .symbol()
              .type(d3.symbolCircle)
              .size(symbolSize + 50)();
          }
    
          switch (shape(point.group)) {
            case "circle":
              return d3
                .symbol()
                .type(d3.symbolCircle)
                .size(symbolSize + 50)();
            case "square":
              return d3
                .symbol()
                .type(d3.symbolSquare)
                .size(symbolSize + 50)();
            case "triangle":
              return d3
                .symbol()
                .type(d3.symbolTriangle)
                .size(symbolSize + 50)();
            case "diamond":
              return diamondShape((symbolSize + 50) / 10);
            default:
              return d3
                .symbol()
                .type(d3.symbolCircle)
                .size(symbolSize + 50)();
          }
        })
        .attr(
          "transform",
          `translate(${xScale(point.xvalue)},${yScale(point.yvalue)})`
        )
        .attr("fill", "none")
        .attr("stroke", "#222")
        .attr("stroke-width", 2)
        .style("pointer-events", "none");
    }

function updateHighlightAll(svgContainer, point, state, enableDropdownMode, highlightFillColour) {
  if (enableDropdownMode) {
    state.isDropdownMode = true;
  }

  const areaId = point.name;

  // Remove old highlight shapes
  svgContainer.selectAll(".point-highlight").remove();

  const matchingPoints = d3.selectAll(`.circle-${removeSpaces(areaId)}`);

  // Base highlight layer: orange fill with white stroke
  matchingPoints
    .clone(true)
    .attr("class", "point-highlight")
    .attr("fill", "#F39431")
    .style("pointer-events", "none")
    .attr("stroke", "#ffffff")
    .attr("stroke-width", 4)
    .raise();

  // Top highlight layer: black outline
  matchingPoints
    .clone(true)
    .attr("class", "point-highlight")
    .attr("fill", highlightFillColour || "none")
    .style("pointer-events", "none")
    .attr("stroke", "#222")
    .attr("stroke-width", 2)
    .raise();
}

// Update tooltip content
function updateTooltip(tooltip, point, config) {
  const xFormatted = point.formattedValue || config.xValueFormat(point.xvalue);
  const yFormatted = config.yValueFormat(point.yvalue);

  let tooltipContent = `<div style="font-weight: bold; margin-bottom: 8px;">${point.name}</div>`;


  if (config.showGroup) {
    tooltipContent += `<div style="margin-bottom: 2px;">${config.groupLabel}: ${point.group}</div>`;
  }


  if (config.showXValue) {
    const marginBottom = config.showYValue ? "margin-bottom: 2px;" : "";
    tooltipContent += `<div style="${marginBottom}">${config.xLabel}: ${xFormatted}</div>`;
  }


  if (config.showYValue) {
    tooltipContent += `<div>${config.yLabel}: ${yFormatted}</div>`;
  }

  // ADD SIZE INFORMATION
  if (config.showSize && point[config.sizeField] !== undefined) {
    const sizeFormatted = config.sizeValueFormat(point[config.sizeField]);
    tooltipContent += `<div>${config.sizeLabel}: ${sizeFormatted}</div>`;
  }

  tooltip.html(tooltipContent);
}

// Position tooltip
function positionTooltip(tooltip, svgContainer, pointX, pointY, config) {
  const containerRect = svgContainer.node().getBoundingClientRect();
  const containerWidth =
    svgContainer.attr("width") ||
    svgContainer.node().getBoundingClientRect().width;

  // Position tooltip on left if point is on right half of container
  const offsetX =
    pointX > containerWidth / 2
      ? -config.offset.x - parseInt(config.width) + config.margin.left
      : config.offset.x + config.margin.left;

  tooltip
    .style("left", containerRect.left + pointX + offsetX + "px")
    .style(
      "top",
      containerRect.top + pointY + config.offset.y + config.margin.top + "px"
    )
    .style("visibility", "visible");
}

// Hide tooltip and highlight
function hideTooltipAndHighlight(tooltip, svgContainer, state) {
  tooltip.style("visibility", "hidden");
  svgContainer.selectAll(".point-highlight").remove();
  state.currentHighlight = null;
}

// Highlight point by index
function highlightPointByIndex(
  pointIndex,
  data,
  svgContainer,
  xScale,
  yScale,
  tooltip,
  config,
  state,
  shape,
  getSymbolSize,
  sizeScale,
  highlightFillColour
) {
  if (pointIndex >= 0 && pointIndex < data.length) {
    const point = data[pointIndex];
    state.currentHighlight = pointIndex;
    state.isKeyboardMode = false;
    state.isDropdownMode = true; // Enable dropdown mode

    updateHighlight(
      svgContainer,
      point,
      xScale,
      yScale,
      shape,
      getSymbolSize,
      sizeScale,
      highlightFillColour
    );
    updateTooltip(tooltip, point, config);
    positionTooltip(
      tooltip,
      svgContainer,
      xScale(point.xvalue),
      yScale(point.yvalue),
      config
    );
  }
}

// Clear highlight and disable dropdown mode
function clearHighlightAndDropdownMode(tooltip, svgContainer, state) {
  hideTooltipAndHighlight(tooltip, svgContainer, state);
  state.isDropdownMode = false;
}

// Create cleanup function
function createCleanupFunction(tooltip, overlay, svgContainer, state, instruction) {
  return function cleanup() {
    tooltip.remove();
    overlay.remove();
    if (instruction) {
      instruction.remove();
    }
    svgContainer.selectAll(".point-highlight").remove();
    const svgElement = svgContainer.node().parentNode;
    d3.select(svgElement)
      .on("keydown", null)
      .on("focus", null)
      .on("blur", null)
      .on("pointerdown", null);
    state.keyboardIndex = 0;
    state.isKeyboardMode = false;
    state.currentHighlight = null;
  };
}

/*
 * Adapted from ONSdigital/explore-local-statistics-app:
 * src/lib/components/charts/labelHelpers.ts
 *
 * MIT License
 * Copyright (c) 2025 Crown Copyright (Office for National Statistics)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

function labelPlacer(zs) {
  const batches = [];
  for (const z of zs) {
    batches.push({ size: 1, mean: z });
    while (batches.length > 1) {
      const b = batches[batches.length - 2];
      const c = batches[batches.length - 1];
      if (b.mean < c.mean) break;
      b.mean = (b.mean * b.size + c.mean * c.size) / (b.size + c.size);
      b.size += c.size;
      batches.pop();
    }
  }
  const xs = [];
  for (const batch of batches) {
    for (let i = 0; i < batch.size; i++) xs.push(batch.mean);
  }
  return xs;
}

export function positionDirectLabels(
  labels,
  { chartHeight, minSpacing = 0, elbowRoom = 6 }
) {
  if (labels.length === 0) return [];

  const sortedYs = labels
    .map((label, i) => ({ y: label.originalY, height: label.height, i }))
    .sort((a, b) => a.y - b.y);

  const cumulativeHeights = Array(labels.length).fill(0);
  for (let j = 1; j < sortedYs.length; j++) {
    cumulativeHeights[j] =
      cumulativeHeights[j - 1] +
      (sortedYs[j - 1].height + sortedYs[j].height) / 2 +
      minSpacing;
  }

  const baselinedYs = sortedYs.map(({ y }, i) => y - cumulativeHeights[i]);
  const regressedYs = labelPlacer(baselinedYs);
  const minBaseline = sortedYs[0].height / 2;
  const last = sortedYs.length - 1;
  const maxBaseline = chartHeight - sortedYs[last].height / 2 - cumulativeHeights[last];
  const yLabelPositions = regressedYs.map((y, i) => {
    // A common bound preserves spacing; if the labels cannot fit, keep them in the chart.
    const baseline = minBaseline <= maxBaseline
      ? Math.max(minBaseline, Math.min(maxBaseline, y))
      : y;
    const halfHeight = sortedYs[i].height / 2;
    return Math.max(halfHeight, Math.min(chartHeight - halfHeight, baseline + cumulativeHeights[i]));
  });

  const leaderLineGroups = [];
  sortedYs.forEach((label, i) => {
    const y = yLabelPositions[i];
    const previous = sortedYs[i - 1];
    const threshold = previous
      ? Math.max(30, (previous.height + label.height) / 2 + minSpacing + 1)
      : 30;
    let group = leaderLineGroups[leaderLineGroups.length - 1];
    if (!group || Math.abs(group.y - y) >= threshold) {
      group = { y, items: [] };
      leaderLineGroups.push(group);
    }
    group.items.push(i);
    group.y = y;
  });

  const lookup = Array(labels.length);
  leaderLineGroups.forEach(({ items }) => {
    const middleElbowOffset = items.length > 2 ? elbowRoom : elbowRoom / 2;
    const elbowGap = items.length > 2
      ? middleElbowOffset / Math.floor((items.length - 1) / 2)
      : 0;
    items.forEach((labelIndex, groupIndex) => {
      const elbow = items.length > 1
        ? middleElbowOffset -
          Math.floor(Math.abs(groupIndex - (items.length - 1) / 2)) * elbowGap
        : 0;
      lookup[sortedYs[labelIndex].i] = {
        y: yLabelPositions[labelIndex],
        elbow,
        isDodged: items.length > 1,
      };
    });
  });
  return lookup;
}

/**
 * Creates direct labels for line chart endpoints with collision detection and positioning
 * @param {Object} params - Configuration object
 * @param {Array} params.categories - Array of category names to label
 * @param {Array} params.data - Array of data objects containing the values
 * @param {Object} params.svg - D3 SVG selection where labels will be added
 * @param {Function} params.xScale - D3 x-scale function
 * @param {Function} params.yScale - D3 y-scale function
 * @param {Object} params.margin - Margin object with left, right, top, bottom properties
 * @param {number} params.chartHeight - Height of the chart area
 * @param {Object} params.config - Configuration object containing styling options
 * @param {string} params.config.colourPalette - Array of line colors (for leader lines)
 * @param {Object} params.options - Optional configuration
 * @param {number} params.options.minSpacing - Minimum spacing between labels (default: 12)
 * @param {boolean} params.options.useLeaderLines - Whether to draw leader lines for displaced labels (default: true)
 * @param {string} params.options.leaderLineStyle - Style for leader lines: 'dashed' or 'solid' (default: 'dashed')
 * @param {string} params.options.leaderLineColourMode - 'series' to match series colour or 'mono' for a single colour (default: 'series')
 * @param {string} params.options.leaderLineMonoColour - Colour used when leaderLineColourMode is 'mono' (default: '#707070')
 * @param {number} params.options.leaderLineElbowOffset - Base horizontal offset before grouped elbows are staggered, limited by available space (default: 10)
 * @param {number} params.options.leaderLineEndGap - Small gap before the label edge where the leader terminates (default: 2)
 * @param {number} params.options.labelGap - Horizontal gap (px) between the series endpoint and the direct label anchor (default: 10)
 * @param {number} params.options.labelGapWithLeaderLines - Horizontal gap (px) for labels that require leader lines (default: labelGap)
 * @param {string} params.options.labelLocation - Where the direct label should live.
 *   Allowed values:
 *   - 'margin': label sits in the right margin, aligned to final x.
 *   - 'lastPoint': label sits just right of the series endpoint (last valid point).
 *   - 'marginLeader': label sits in right margin; early-ending series get a leader routed via chart edge.
 *   (default: 'lastPoint')
 * @param {string} params.options.labelStrategy - Optional endpoint selection: 'firstLast', 'last', or 'lastValid'
 * @param {number} params.options.minLabelOffset - Minimum pixels from chart edge for labels (default: 5)
 * @param {number} params.options.xOffset - Horizontal offset applied to all direct labels (default: 0)
 * @param {boolean} params.options.includeDataValue - Whether to include data values in labels (default: false)
 * @param {Function} params.options.valueFormatter - Formatter for data values (default: d3.format(",~f"))
 * @param {Object|null} params.options.colourMap - Map of categories to line colors (default: null)
 */
export function createDirectLabels({
  categories,
  data,
  svg,
  xScale,
  yScale,
  margin,
  chartHeight,
  config,
  options = {},
}) {
  // Set default options
  const {
    minSpacing = 12,
    useLeaderLines = true,
    leaderLineStyle = "dashed",
    leaderLineColourMode = "series",
    leaderLineMonoColour = "#707070",
    leaderLineElbowOffset = 10,
    leaderLineEndGap = 2,
    labelGap = 10,
    labelGapWithLeaderLines = labelGap,
    labelLocation,
    labelStrategy,
    minLabelOffset = 5,
    xOffset = 0,
    includeDataValue = false,
    valueFormatter = d3.format(",~f"),
    colourMap = null
  } = options;

  function normaliseLabelLocation(location) {
    if (!location) return "lastPoint";
    if (location === "margin") return "margin";
    if (location === "marginLeader") return "marginLeader";
    if (location === "lastPoint") return "lastPoint";
    return "lastPoint";
  }

  const resolvedLocation = normaliseLabelLocation(labelLocation);
  const elbowRoom = 6;

  // Remove any existing direct labels and leader lines before adding new ones
  svg.selectAll("text.directLineLabel").remove();
  svg.selectAll(".label-leader-line").remove();

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getLeaderStroke(label) {
    if (leaderLineColourMode === "mono") return leaderLineMonoColour;
    return colourMap?.get(label.category) ?? config.colourPalette[label.categoryIndex % config.colourPalette.length];
  }

  function getLabelEdgeXFromBBox(labelSelection, bbox) {
    const anchor = labelSelection.attr("text-anchor") || "start";
    return anchor === "end" ? bbox.x + bbox.width : bbox.x;
  }

  function updateLabelY(labelSelection, newY) {
    const bbox = labelSelection.node().getBBox();
    const baselineY = Number(labelSelection.attr("y")) + newY - (bbox.y + bbox.height / 2);
    labelSelection.attr("y", baselineY);
    // Relative styled lines move with their parent; only reset explicitly positioned lines.
    labelSelection.selectAll(":scope > tspan[y]").attr("y", baselineY);
  }

  function getRightBoundX() {
    return xScale.range()[1] + (margin?.right ?? 0) - minLabelOffset;
  }

  function getLeftBoundX() {
    return labelStrategy === "firstLast"
      ? xScale.range()[0] - (margin?.left ?? 0) + minLabelOffset
      : minLabelOffset;
  }

  function getMinWrapWidth() {
    return 30;
  }

  function clampLabelXForWrap(anchor, x) {
    const leftBound = getLeftBoundX();
    const rightBound = getRightBoundX();
    const minWrapWidth = getMinWrapWidth();

    if (anchor === "end") {
      // 'end' anchor means the text extends left from x
      return clamp(x, leftBound + minWrapWidth, rightBound);
    }
    // 'start' anchor means the text extends right from x
    return clamp(x, leftBound, rightBound - minWrapWidth);
  }

  function getWrapWidth(anchor, x) {
    const leftBound = getLeftBoundX();
    const rightBound = getRightBoundX();
    const minWrapWidth = getMinWrapWidth();

    const width = anchor === "end" ? x - leftBound : rightBound - x;
    return Math.max(minWrapWidth, width);
  }

  function applyWrapAndMeasure(labelSelection, labelText, x, y, position = "last") {
    const anchor = labelSelection.attr("text-anchor") || "start";
    const clampedX = clampLabelXForWrap(anchor, x);
    const wrapWidth = getWrapWidth(anchor, clampedX);

    labelSelection.attr("x", clampedX).attr("y", y);
    labelSelection.selectAll("tspan").remove();
    if (includeDataValue) {
      labelSelection.text(null);
      labelText.forEach((text, i) => {
        const fontWeight = (position === "first" ? i === 1 : i === 0) ? 700 : 400;
        labelSelection.append("tspan")
          .attr("font-weight", fontWeight)
          .attr("dx", i === 1 ? 5 : 0)
          .attr("fill", adjustColorForContrast(labelSelection.attr("fill"), fontWeight === 700 ? 4.5 : 7))
          .text(text);
      });
      labelSelection.call(wrapStyled, wrapWidth);
    } else {
      labelSelection.attr("fill", adjustColorForContrast(labelSelection.attr("fill"), 7));
      labelSelection.text(labelText);
      labelSelection.call(wrap2, wrapWidth, 0, 1.1, 1, true, "middle");
    }

    return {
      x: clampedX,
      bbox: labelSelection.node().getBBox(),
      wrapWidth,
    };
  }

  /**
   * Find the last valid (non-null, non-undefined) data point for a category
   * @param {Array} data - Array of data objects
   * @param {string} category - Category name to search for
   * @returns {Object|null} - Object with {datum, index} or null if no valid data found
   */
  function findLastValidDataPoint(data, category) {
    for (let i = data.length - 1; i >= 0; i--) {
      if (data[i][category] !== null && data[i][category] !== undefined) {
        return { datum: data[i], index: i };
      }
    }
    return null;
  }

  /**
   * Get the appropriate data point for labeling based on strategy
   * @param {Array} data - Array of data objects
   * @param {string} category - Category name
   * @param {string} location - 'margin', 'lastPoint', or 'marginLeader'
   * @returns {Array} - Label points with datum, index and position
   */
  function getLabelDataPoint(data, category, location) {
    if (labelStrategy === "firstLast") {
      const points = [];

      // Find first valid point
      for (let i = 0; i < data.length; i++) {
        if (data[i][category] !== null && data[i][category] !== undefined) {
          points.push({ datum: data[i], index: i, position: 'first' });
          break;
        }
      }

      // Find last valid point
      for (let i = data.length - 1; i >= 0; i--) {
        if (data[i][category] !== null && data[i][category] !== undefined) {
          // Only add if different from first point
          if (points.length === 0 || points[0].index !== i) {
            points.push({ datum: data[i], index: i, position: 'last' });
          }
          break;
        }
      }

      return points;
    }

    if (labelStrategy === "last" || location === "margin") {
      // Margin labels fall back to the last valid point; 'last' requires a final-row value.
      const lastDatum = data[data.length - 1];
      if (lastDatum[category] !== null && lastDatum[category] !== undefined) {
        return [{ datum: lastDatum, index: data.length - 1, position: 'last' }];
      }
      if (labelStrategy === "last") return [];
    }

    const result = findLastValidDataPoint(data, category);
    return result ? [{ ...result, position: "last" }] : [];
  }

  let labelData = [];

  // Create all labels first and collect their data
  categories.forEach(function (category, index) {
    const labelPoints = getLabelDataPoint(data, category, resolvedLocation);

    labelPoints.forEach(labelPoint => {
      const { datum, index: dataIndex, position } = labelPoint;

      const xPos = xScale(datum.date);
      const yPos = yScale(datum[category]);

      const chartWidth = xScale.range()[1];
      const endedEarly = position === "last" && dataIndex !== data.length - 1;

      let labelX;
      let placementMode;
      if (position === "first") {
        labelX = xPos - labelGap;
        placementMode = "left";
      } else if (resolvedLocation === "margin" || resolvedLocation === "marginLeader") {
        labelX = chartWidth + labelGap;
        placementMode = "rightMargin";
      } else {
        labelX = xPos + labelGap;
        placementMode = "right";
      }

      labelX += xOffset;

      let labelText = category;
      if (includeDataValue) {
        const value = datum[category];
        const formattedValue = valueFormatter(value);
        if (position == "first") { labelText = [category, formattedValue]; }
        else { labelText = [formattedValue, category]; }
      }

      const lineColor = config.colourPalette[index % config.colourPalette.length];
      // Use colour from map if available, it has the correct line colour
      const baseColor = colourMap?.get(category) ?? lineColor;

      if (!baseColor) {
        console.warn(`No colour found for category: ${category}`);
      }

      const label = svg
        .append("text")
        .attr("class", "directLineLabel")
        .attr("x", labelX)
        .attr("y", yPos)
        .attr("dominant-baseline", "middle")
        .attr("text-anchor", placementMode === "left" ? "end" : "start")
        .attr("fill", baseColor);

      const wrapped = applyWrapAndMeasure(label, labelText, labelX, yPos, position);
      const bbox = wrapped.bbox;

      labelData.push({
        node: label,
        x: wrapped.x,
        y: yPos,
        originalY: yPos,
        dataX: xPos, // Store the actual data point x position
        dataY: yPos,
        height: bbox.height,
        width: bbox.width,
        category: category,
        labelText: labelText,
        categoryIndex: index,
        dataIndex: dataIndex,
        isLastPoint: dataIndex === data.length - 1,
        position: position,
        endedEarly: endedEarly,
        placementMode: placementMode,
      });
    });
  });

  function forceLeaderLineForLabel(label) {
    return resolvedLocation === "marginLeader" && label.endedEarly === true;
  }

  function needsLeaderLineForLabel(label) {
    // Any label in a collision cluster should show a leader line for consistency
    // (e.g. when three labels are packed, the middle one also gets a leader line).
    if (label.inCluster) return true;

    // Otherwise, only when vertically displaced…
    if (Math.abs(label.y - label.originalY) > 1) return true;

    // …or when 'marginLeader' intentionally routes to the chart edge.
    return forceLeaderLineForLabel(label);
  }

  function shouldUseGapWithLeaderLines(label) {
    // Larger gap is used for labels that are actually displaced / clustered.
    // For 'marginLeader' early-ending series, do NOT apply the larger gap
    // unless the label is also being moved to accommodate other labels.
    return label.inCluster || Math.abs(label.y - label.originalY) > 1;
  }

  function desiredXForLabel(label) {
    const gap = label.usesLeaderGap ? labelGapWithLeaderLines : labelGap;

    if (label.placementMode === "rightMargin") {
      return xScale.range()[1] + gap + xOffset;
    }
    if (label.placementMode === "left") {
      return label.dataX - gap + xOffset;
    }
    return label.dataX + gap + xOffset;
  }

  function layoutLabelYPositions() {
    for (const position of ["first", "last"]) {
      const sideLabels = labelData.filter(label => label.position === position);
      const positions = positionDirectLabels(sideLabels, { chartHeight, minSpacing, elbowRoom });
      sideLabels.forEach((label, i) => {
        label.y = positions[i].y;
        label.elbow = positions[i].elbow;
        label.inCluster = positions[i].isDodged;
      });
    }
  }

  // Layout pass 1: compute y positions based on initial wrapping
  layoutLabelYPositions();

  // Rewrapping can bring more labels into a group. Promote each label's gap at most
  // once so the layout settles without oscillating between wrap widths.
  for (let pass = 0; pass < labelData.length; pass++) {
    let anyRewrapped = false;
    for (const label of labelData) {
      if (label.usesLeaderGap || !shouldUseGapWithLeaderLines(label)) continue;
      label.usesLeaderGap = true;
      const newX = desiredXForLabel(label);
      if (Math.abs(newX - label.x) > 0.5) {
        const wrapped = applyWrapAndMeasure(label.node, label.labelText, newX, label.originalY, label.position);
        label.x = wrapped.x;
        label.width = wrapped.bbox.width;
        label.height = wrapped.bbox.height;
        anyRewrapped = true;
      }
    }
    if (!anyRewrapped) break;
    layoutLabelYPositions();
  }

  // Apply the final positions and draw orthogonal leader lines if needed
  labelData.forEach((label) => {
    updateLabelY(label.node, label.y);

    if (useLeaderLines && needsLeaderLineForLabel(label)) {
      const strokeDashArray = leaderLineStyle === "dashed" ? "2,2" : "none";
      const bbox = label.node.node().getBBox();
      const labelEdgeX = getLabelEdgeXFromBBox(label.node, bbox);
      const labelCenterY = bbox.y + bbox.height / 2;

      const dir = labelEdgeX >= label.dataX ? 1 : -1;

      // For early-ending series in 'marginLeader', route the leader via the chart's right edge.
      // Otherwise, use a small elbow offset from the data point.
      const preferredVerticalX =
        resolvedLocation === "marginLeader" && label.endedEarly === true
          ? xScale.range()[1]
          : null;

      const endX = labelEdgeX - dir * leaderLineEndGap;

      const startX = preferredVerticalX ?? label.dataX;
      const availableRoom = Math.max(0, dir * (endX - startX));
      const baseOffset = Math.min(leaderLineElbowOffset, availableRoom / 2);
      const stagger = label.elbow * Math.min(1, availableRoom / (2 * elbowRoom));
      const elbowX = startX + dir * (baseOffset + stagger);

      // Special case: marginLeader early-ending series that are not displaced/clustered.
      // Draw a single horizontal leader (no vertical segment) to avoid a tiny visual "kink".
      const isUndisplaced = Math.abs(label.y - label.originalY) <= 1;
      const simpleHorizontalLeader =
        resolvedLocation === "marginLeader" &&
        label.endedEarly === true &&
        label.inCluster !== true &&
        isUndisplaced;

      if (simpleHorizontalLeader) {
        svg
          .append("path")
          .attr("class", "label-leader-line")
          // Move to the series endpoint (M), then draw horizontally (H) to the label's end gap.
          .attr("d", `M${label.dataX},${label.dataY} H${endX}`)
          .attr("fill", "none")
          .attr("stroke", getLeaderStroke(label))
          .attr("stroke-width", 1)
          .attr("stroke-dasharray", strokeDashArray);
        return;
      }

      // Leader: horizontal -> vertical -> horizontal
      svg
        .append("path")
        .attr("class", "label-leader-line")
        .attr("d", `M${label.dataX},${label.dataY} H${elbowX} V${labelCenterY} H${endX}`)
        .attr("fill", "none")
        .attr("stroke", getLeaderStroke(label))
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", strokeDashArray);
    }
  });

  return labelData; // Return label data in case caller needs it
}

export function getHeightWidthFromTextwithNestedTspan(textSel) {
  const textNode = textSel.node();
  const lineCount = +textSel.attr("data-line-count") || 1;

  const fontSize = parseFloat(
    window.getComputedStyle(textNode).fontSize
  );

  const lineHeightEm = 1.1; // MUST match wrap
  const height = lineCount * fontSize * lineHeightEm;

  let width = 0;

  textSel.selectAll("tspan").each(function () {
    const w = this.getComputedTextLength();
    if (w > width) width = w;
  });


  return { width, height };
}


function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    }
    : null;
}

// Convert RGB to HSL
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;

  if (max === min) {
    h = s = 0; // achromatic
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h, s, l };
}

// Convert HSL to RGB
function hslToRgb(h, s, l) {
  let r, g, b;

  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

// Convert RGB to hex
function rgbToHex(r, g, b) {
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

// Calculate contrast ratio between two luminance values
function getContrastRatio(lum1, lum2) {
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

function getLuminance(r, g, b) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function adjustColorForContrast(
  hex,
  requiredContrast = 3,
  backgroundHex = "#FFFFFF",
  saturationBoost = 0.1
  // 0-1 Increase saturation to nake colors more vivid
) {
  let rgb = hexToRgb(hex);
  if (!rgb) return hex;

  // Parse background and handle its transparency
  let bgRgb = hexToRgb(backgroundHex);
  if (!bgRgb) bgRgb = { r: 255, g: 255, b: 255, a: 1 }; // fallback to white

  // If background has transparency, composite it against white first
  if (bgRgb.a !== undefined && bgRgb.a < 1) {
    bgRgb = {
      r: Math.round(bgRgb.r * bgRgb.a + 255 * (1 - bgRgb.a)),
      g: Math.round(bgRgb.g * bgRgb.a + 255 * (1 - bgRgb.a)),
      b: Math.round(bgRgb.b * bgRgb.a + 255 * (1 - bgRgb.a)),
      a: 1,
    };
  }

  // Now handle foreground color transparency against the (now opaque) background
  if (rgb.a !== undefined && rgb.a < 1) {
    rgb = {
      r: Math.round(rgb.r * rgb.a + bgRgb.r * (1 - rgb.a)),
      g: Math.round(rgb.g * rgb.a + bgRgb.g * (1 - rgb.a)),
      b: Math.round(rgb.b * rgb.a + bgRgb.b * (1 - rgb.a)),
    };
  }

  const bgLuminance = getLuminance(bgRgb.r, bgRgb.g, bgRgb.b);
  let luminance = getLuminance(rgb.r, rgb.g, rgb.b);
  let contrast = getContrastRatio(bgLuminance, luminance);

  if (contrast >= requiredContrast) return hex;

  let hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  hsl.s = Math.min(1, hsl.s + saturationBoost);

  const step = 0.02;
  while (contrast < requiredContrast && hsl.l > 0) {
    hsl.l = Math.max(0, hsl.l - step);
    rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
    luminance = getLuminance(rgb.r, rgb.g, rgb.b);
    contrast = getContrastRatio(bgLuminance, luminance);
  }

  return rgbToHex(rgb.r, rgb.g, rgb.b);
}
export function getTextColorFromBackground(
  backgroundHex,
  requiredContrast = 3
) {
  const rgb = hexToRgb(backgroundHex);
  if (!rgb) return "#222"; // Return black if invalid hex

  const backgroundLuminance = getLuminance(rgb.r, rgb.g, rgb.b);

  const whiteLuminance = 1;
  const blackLuminance = 0;

  const whiteContrast = getContrastRatio(backgroundLuminance, whiteLuminance);
  const blackContrast = getContrastRatio(backgroundLuminance, blackLuminance);
  const darkContrast = getContrastRatio(backgroundLuminance, getLuminance(34, 34, 34));

  if (whiteContrast >= requiredContrast) {
    return "#ffffff";
  } else if (darkContrast >= requiredContrast) {
    return "#222";
  } else if (blackContrast >= requiredContrast) {
    return "#000000";
  } else {
    return whiteContrast > blackContrast ? "#ffffff" : "#000000";
  }
}


/**
 * Adds a data label with a white rectangle background for readability.
 * @param {Object} params
 * @param {d3.Selection} params.selection - The parent selection (e.g., svg or g).
 * @param {Array} params.data - The data array to bind.
 * @param {function} params.valueAccessor - Function to get label text from datum.
 * @param {function} params.xAccessor - Function to get x position from datum.
 * @param {function} params.yAccessor - Function to get y position from datum.
 * @param {function} params.dxAccessor - Function to get dx for text from datum.
 * @param {function} params.anchorAccessor - Function to get text-anchor from datum.
 * @param {function} params.fillAccessor - Function to get text fill color from datum.
 * @param {function} params.fontWeightAccessor - Function to get font weight from datum.
 */
export function addLabelWithBackground({
  selection,
  data,
  valueAccessor,
  xAccessor,
  yAccessor,
  dxAccessor,
  anchorAccessor,
  fillAccessor,
  fontWeightAccessor,
  labelType = "default",
  background = true
}) {
  // Join a group for each label, using labelType for unique class
  const labelGroups = selection
    .selectAll(`g.dataLabelGroup.${labelType}`)
    .data(data, d => d.name + labelType)
    .join("g")
    .attr("class", `dataLabelGroup ${labelType}`)
    .attr("transform", (d) => `translate(${xAccessor(d)},${yAccessor(d)})`);

  // Add text first (to measure bbox)
  labelGroups.each(function (d) {
    const g = d3.select(this);
    g.selectAll("text").remove();
    g.selectAll("rect").remove();
    g.append("text")
      .attr("class", "dataLabels tempMeasure")
      .attr("dy", 6)
      .attr("dx", dxAccessor(d))
      .attr("text-anchor", anchorAccessor(d))
      .style("font-weight", fontWeightAccessor(d))
      .style("opacity", 0)
      .text(valueAccessor(d));
  });

  // Now add rect and visible text
  labelGroups.each(function (d) {
    const g = d3.select(this);
    const text = g.select("text.tempMeasure");
    const node = text.node();
    let bbox = { width: 24, height: 16, x: 0, y: 0 };
    if (node) {
      bbox = node.getBBox();
    }
    if (background) {
      g.append("rect")
        .attr("x", bbox.x - 3)
        .attr("y", bbox.y - 1)
        .attr("width", bbox.width + 6)
        .attr("height", bbox.height + 2)
        .attr("fill", "white")
        .attr("rx", 2)
        .attr("ry", 2)
        .attr("opacity", 0.9);
    }
    g.append("text")
      .attr("class", "dataLabels")
      .attr("dy", 6)
      .attr("dx", dxAccessor(d))
      .attr("text-anchor", anchorAccessor(d))
      .style("font-weight", fontWeightAccessor(d))
      .attr("fill", fillAccessor(d))
      .text(valueAccessor(d));
    text.remove();
  });
}

function getScaleType(scale) {
  if (typeof scale.bandwidth === "function") return "band";
  if (typeof scale.ticks === "function") return "time";
  throw new Error("Unsupported scale type");
}

const customTemporalAxisBaseDomainKey = Symbol("customTemporalAxisBaseDomain");

function cloneTimeDomain(domain) {
  return domain.map(d => new Date(d));
}

function timeDomainsEqual(domainA, domainB) {
  return Array.isArray(domainA) &&
    Array.isArray(domainB) &&
    domainA.length === domainB.length &&
    domainA.every((d, i) => +d === +domainB[i]);
}

function getExpandedTimeDomain(domain, primaryLevel, forceFullLastPrimaryUnit = false) {
  const nextDomain = cloneTimeDomain(domain);

  if (!forceFullLastPrimaryUnit || !primaryLevel || nextDomain.length < 2) {
    return nextDomain;
  }

  const domainEnd = nextDomain[nextDomain.length - 1];
  const finalBoundary = primaryLevel.interval.floor(domainEnd);

  nextDomain[nextDomain.length - 1] = primaryLevel.interval.offset(finalBoundary, 1);
  return nextDomain;
}

function isMajorTick(d, secondaryLevel) {
  if (!secondaryLevel) return false;

  // For custom interval: floor to parent interval
  if (secondaryLevel.interval && typeof secondaryLevel.interval.floor === "function") {
    const parentFloor = secondaryLevel.interval.floor(new Date(d));
    return parentFloor.getTime() === new Date(d).getTime();
  }

  // Standard D3 interval: parent interval is standard D3
  return secondaryLevel.interval.floor(d).getTime() === new Date(d).getTime();
};


function buildTimeHierarchy({ yearStartMonth = 0 } = {}) {
  // --------------------------------
  // Custom fiscal/academic year interval
  // --------------------------------
  function customYearInterval(startMonth) {
    const floor = d =>
      d3.utcMonth.floor(
        d3.utcMonth.offset(
          d,
          -((d.getUTCMonth() - startMonth + 12) % 12)
        )
      );

    const offset = (d, step) =>
      d3.utcMonth.offset(floor(d), step * 12);

    const range = (start, stop) => {
      const dates = [];
      let current = floor(start);

      while (current < stop) {
        dates.push(new Date(current));
        current = offset(current, 1);
      }

      return dates;
    };

    return { floor, offset, range };
  }

  // --------------------------------
  // Custom fiscal quarter interval
  // --------------------------------
  function customQuarterInterval(startMonth) {
    const floor = d => {
      const shifted =
        (d.getUTCMonth() - startMonth + 12) % 12;
      const q = Math.floor(shifted / 3) * 3;
      return d3.utcMonth.floor(
        d3.utcMonth.offset(d, -(shifted - q))
      );
    };

    const offset = (d, step) =>
      d3.utcMonth.offset(floor(d), step * 3);

    const range = (start, stop) => {
      const dates = [];
      let current = floor(start);

      while (current < stop) {
        dates.push(new Date(current));
        current = offset(current, 1);
      }

      return dates;
    };

    return { floor, offset, range };
  }

  const yearInterval = customYearInterval(yearStartMonth);
  const quarterInterval = customQuarterInterval(yearStartMonth);

  return {
    day: {
      interval: d3.utcDay,
      format: d3.utcFormat("%d"),
      key: d => d.getUTCDate(),
      parent: "month"
    },

    month: {
      interval: d3.utcMonth,
      format: d3.utcFormat("%b"),
      key: d => d.getUTCMonth(),
      parent: "year"
    },

    quarter: {
      interval: quarterInterval,
      format: d => {
        const shifted =
          (d.getUTCMonth() - yearStartMonth + 12) % 12;
        return `Q${Math.floor(shifted / 3) + 1}`;
      },
      key: d => {
        const shifted =
          (d.getUTCMonth() - yearStartMonth + 12) % 12;
        return Math.floor(shifted / 3);
      },
      parent: "year"
    },

    year: {
      interval: yearInterval,
      format: d => {
        const y = yearInterval.floor(d).getUTCFullYear();
        return yearStartMonth === 0
          ? `${y}`
          : `${y}/${(y + 1).toString().slice(-2)}`;
      },
      key: d => yearInterval.floor(d).getUTCFullYear(),
      parent: null
    }
  };
}


function buildTimeRanges(ticks, domainStart, domainEnd, finalRangeLevel = null) {
  const ranges = [];
  const rangeTicks = [...ticks];

  if (
    finalRangeLevel &&
    rangeTicks.length &&
    +finalRangeLevel.interval.floor(domainEnd) === +domainEnd &&
    +rangeTicks[rangeTicks.length - 1] === +domainEnd
  ) {
    rangeTicks.push(finalRangeLevel.interval.offset(domainEnd, 1));
  }

  if (!rangeTicks.length) return ranges;

  if (rangeTicks[0] > domainStart) {
    ranges.push({ start: domainStart, end: rangeTicks[0] });
  }

  for (let i = 0; i < rangeTicks.length - 1; i++) {
    ranges.push({
      start: rangeTicks[i],
      end: rangeTicks[i + 1]
    });
  }

  if (rangeTicks[rangeTicks.length - 1] < domainEnd) {
    ranges.push({
      start: rangeTicks[rangeTicks.length - 1],
      end: domainEnd
    });
  }

  return ranges.map(r => ({
    ...r,
    mid: new Date((r.start.getTime() + r.end.getTime()) / 2)
  }));
}

function renderTimeTicks({
  g,
  scale,
  orient,
  primaryLevel,
  secondaryLevel,
  minorTickSize = 10,
  majorTickSize = 25,
  minorStrokeWidth = 1,
  majorStrokeWidth = 1.5,
  minorStroke = ONScolours.grey20,
  majorStroke = ONScolours.grey40
}) {
  const sign = orient === "bottom" ? 1 : -1;

  // -----------------------------
  // 1. Generate ticks safely
  // -----------------------------
  let ticks;

  // If interval has 'range', assume custom interval
  if (primaryLevel.interval && typeof primaryLevel.interval.range === "function") {
    const domainStart = new Date(scale.domain()[0]);
    const domainEnd = new Date(scale.domain()[scale.domain().length - 1] || scale.domain()[1]);
    ticks = primaryLevel.interval.range(domainStart, domainEnd);
  } else {
    // Standard D3 interval: scale.ticks(interval) returns numbers or Dates
    ticks = scale.ticks(primaryLevel.interval).map(d => new Date(d));
  }

  const axisGen =
    orient === "top"
      ? d3.axisTop(scale)
      : d3.axisBottom(scale);

  axisGen
    .tickValues(ticks)
    .tickSize(0)
    .tickFormat("");

  g.call(axisGen);

  g.selectAll(".tick line")
    .attr("y1", 0)
    .attr("y2", d =>
      isMajorTick(d, secondaryLevel)
        ? majorTickSize * sign
        : minorTickSize * sign
    )
    .attr("stroke-width", d =>
      isMajorTick(d, secondaryLevel)
        ? majorStrokeWidth
        : minorStrokeWidth
    )
    .attr("stroke", d =>
      isMajorTick(d, secondaryLevel)
        ? majorStroke
        : minorStroke
    );
}


function buildParentRanges(ticks, parentLevel, domainStart, domainEnd) {
  const groups = d3.groups(ticks, d =>
    parentLevel.key(parentLevel.interval.floor(d))
  );

  return groups.map(([, group]) => {
    const floored = parentLevel.interval.floor(group[0]);

    const start = d3.max([floored, domainStart]);
    const end = d3.min([
      parentLevel.interval.offset(floored, 1),
      domainEnd
    ]);

    return {
      start,
      end,
      mid: new Date((start.getTime() + end.getTime()) / 2)
    };
  });
}

function buildBandParentRanges(domain, parentLevel) {
  const groups = d3.groups(
    domain,
    d => parentLevel.interval.floor(d).getTime()
  );

  return groups.map(([, values]) => {
    const first = values[0];
    const last = values[values.length - 1];

    const startDate = parentLevel.interval.floor(first);
    const endDate = parentLevel.interval.offset(startDate, 1);

    return {
      startDate,
      endDate,
      first,
      last
    };
  });
}


function renderRangeLabels({
  g,
  scale,
  ranges,
  format,
  minWidth,
  offset,
  bold = false
}) {
  const visible = ranges.filter(r =>
    Math.abs(scale(r.end) - scale(r.start)) >= minWidth
  );

  if (!visible.length) return;

  const layer = g.append("g")
    .attr("class", "axis-label-layer")
    .attr("transform", `translate(0, ${offset})`);

  layer.selectAll("text")
    .data(visible)
    .join("text")
    .attr("x", d => scale(d.mid))
    .attr("y", 0)
    .attr("text-anchor", "middle")
    .attr("dy", "0.71em")
    .style("font-weight", bold ? 600 : null)
    .text(d => format(d.mid));

  return layer;
}


function renderBandLabels({
  g,
  scale,
  domain,
  format,
  minWidth = null,
  offset
}) {
  const bw = scale.bandwidth();
  const step = scale.step();

  minWidth = minWidth || step;

  // -----------------------------
  // 1. Build label data
  // -----------------------------
  const labelData = domain.map(d => ({
    start: scale(d),
    end: scale(d) + bw,
    mid: scale(d) + bw / 2,
    date: d
  }));

  // -----------------------------
  // 2. Measure text widths
  // -----------------------------
  const temp = g.append("g").attr("class", "temp-labels").style("visibility", "hidden");

  labelData.forEach(d => {
    temp.append("text")
      .attr("x", 0)
      .attr("y", 0)
      // .attr("font-size", fontSize)
      .attr("font-family", "Open Sans")
      .text(format(d.date));
  });

  const textWidths = temp.selectAll("text").nodes().map(node => node.getBBox().width);
  temp.remove();

  // Add width info
  labelData.forEach((d, i) => d.textWidth = textWidths[i]);

  // -----------------------------
  // 3. Filter by min width
  // -----------------------------
  const allFit = labelData.every(d => d.textWidth <= step);

  let visible;
  // Fallback: first/last if nothing fits
  if (!allFit) {
    const first = labelData[0];
    const last = labelData[labelData.length - 1];
    visible = [last];
    if (first !== last) visible.push(first);
  } else {
    visible = labelData
  }

  const layer = g.append("g")
    .attr("class", "axis-label-layer")
    .attr("transform", `translate(0, ${offset})`);

  layer.selectAll("text")
    .data(visible)
    .join("text")
    .attr("x", d => d.mid)
    .attr("y", 0)
    .attr("text-anchor", "middle")
    .attr("dy", "0.71em")
    .text(d => format(d.date));

  return layer;
}

function renderBandParentLabels({
  g,
  scale,
  domain,
  parentLevel,
  format,
  offset
}) {
  if (!parentLevel) return;

  const bw = scale.bandwidth();
  const padding = scale.step() - bw;

  const groups = d3.groups(domain, d =>
    parentLevel.interval.floor(d).getTime()
  );

  const ranges = groups.map(([, values]) => {
    const first = values[0];
    const last = values[values.length - 1];

    const start = scale(first) - padding / 2;
    const end = scale(last) + bw + padding / 2;

    return {
      mid: start + (end - start) / 2,
      date: parentLevel.interval.floor(first),
      width: end - start
    };
  });

  if (!ranges.length) return;

  const layer = g.append("g")
    .attr("class", "axis-parent-label-layer")
    .attr("transform", `translate(0, ${offset})`);

  layer.selectAll("text")
    .data(ranges)
    .join("text")
    .attr("x", d => d.mid)
    .attr("y", 0)
    .attr("text-anchor", "middle")
    .attr("dy", "0.71em")
    .style("font-weight", 600)
    .text(d => format(d.date));

  return layer;
}

function resolveLevels({
  hierarchy,
  domain,
  scaleType,
  primaryUnitOverride,
  secondaryTimeUnit
}) {
  let primaryLevel;

  if (primaryUnitOverride) {
    primaryLevel = hierarchy[primaryUnitOverride];
    if (!primaryLevel) {
      throw new Error(`Invalid primary unit: ${primaryUnitOverride}`);
    }
  } else {
    // automatic defaults
    if (scaleType === "band") {
      const spanDays = (domain[domain.length - 1] - domain[0]) / (1000 * 60 * 60 * 24)

      primaryLevel = spanDays <= 31
        ? hierarchy.day
        : spanDays <= 365
          ? hierarchy.month
          : hierarchy.year;
    } else {
      const spanMonths =
        (domain[1] - domain[0]) / (1000 * 60 * 60 * 24 * 30.44);

      primaryLevel =
        spanMonths <= 12
          ? hierarchy.month
          : spanMonths <= 36
            ? hierarchy.quarter
            : hierarchy.year;
    }
  }

  const secondaryLevel =
    secondaryTimeUnit === false
      ? null
      : secondaryTimeUnit == null || secondaryTimeUnit == "" || secondaryTimeUnit == "auto" || secondaryTimeUnit == "parent"
        ? hierarchy[primaryLevel.parent]
        : secondaryTimeUnit != null && hierarchy[secondaryTimeUnit]
          ? hierarchy[secondaryTimeUnit]
          : null;

  return { primaryLevel, secondaryLevel };
}

function drawBandParentBoundaries({
  g,
  scale,
  domain,
  parentLevel,
  orient = "bottom",
  height,
  stroke = "#B3B3B3"
}) {
  if (!parentLevel || domain.length === 0) return;

  const sign = orient === "bottom" ? 1 : -1;
  const bandwidth = scale.bandwidth();
  const step = scale.step();
  const paddingInnerPx = step - bandwidth;

  const domainStart = domain[0];
  const domainEnd = domain[domain.length - 1];

  const parentRanges = buildBandParentRanges(domain, parentLevel);
  const boundaries = new Set();

  parentRanges.forEach(r => {
    const fullyInside =
      r.startDate >= domainStart &&
      r.endDate <= d3.utcDay.offset(domainEnd, 1);

    const overlaps =
      r.endDate > domainStart &&
      r.startDate < d3.utcDay.offset(domainEnd, 1);

    if (!overlaps) return;

    // whole parent unit
    if (fullyInside) {
      boundaries.add(r.startDate.getTime());
      boundaries.add(r.endDate.getTime());
      return;
    }

    // domain enters parent
    if (domainStart > r.startDate && domainStart < r.endDate) {
      boundaries.add(r.endDate.getTime());
    }

    // domain exits parent
    if (domainEnd >= r.startDate && domainEnd < r.endDate) {
      boundaries.add(r.startDate.getTime());
    }
  });

  if (!boundaries.size) return;

  const xPositions = [];

  boundaries.forEach(t => {
    const date = new Date(t);

    const idx = domain.findIndex(d => d >= date);
    if (idx === -1) return;

    const d = domain[idx];

    // left boundary
    if (parentLevel.interval.floor(d).getTime() === t) {
      xPositions.push(scale(d) - paddingInnerPx / 2);
    }

    // right boundary
    const prev = domain[idx - 1];
    if (
      prev &&
      parentLevel.interval.offset(
        parentLevel.interval.floor(prev),
        1
      ).getTime() === t
    ) {
      xPositions.push(
        scale(prev) + bandwidth + paddingInnerPx / 2
      );
    }
  });

  if (!xPositions.length) return;

  g.append("g")
    .attr("class", "axis-parent-boundaries")
    .selectAll("line")
    .data(xPositions)
    .join("line")
    .attr("x1", d => d)
    .attr("x2", d => d)
    .attr("y1", 0)
    .attr("y2", height * sign)
    .attr("stroke", stroke)
    .attr("stroke-width", 1);
}

export function customTemporalAxis(scaleInput) {
  let scale = scaleInput || null;
  let orient = "bottom";
  let tickSize = 10;
  let tickPadding = 6;
  let minLabelWidth = 24;

  let primaryUnitOverride = null;
  let primaryFormatOverride = null;
  let secondaryTimeUnit = "parent"; // "parent" | null
  let secondaryFormatOverride = null;

  let yearStartMonth = 0;
  let forceFullLastPrimaryUnit = false;

  function axis(selection) {
    selection.each(function () {
      if (!scale) throw new Error("customTemporalAxis requires a scale");

      const scaleType = getScaleType(scale);
      const hierarchy = buildTimeHierarchy({ yearStartMonth });
      const levelDomain = scaleType === "time" && scale[customTemporalAxisBaseDomainKey]
        ? cloneTimeDomain(scale[customTemporalAxisBaseDomainKey])
        : scale.domain();

      const { primaryLevel, secondaryLevel } = resolveLevels({ hierarchy, domain: levelDomain, scaleType, primaryUnitOverride, secondaryTimeUnit })

      if (scaleType === "time") {
        expandCustomTemporalAxisDomain(scale, {
          timeUnit: primaryUnitOverride,
          yearStartMonth,
          forceFullLastPrimaryUnit
        });
      }

      const g = d3.select(this);
      g.selectAll("*").remove();

      if (scaleType === "time") {
        renderTimeAxis(g, scale, primaryLevel, secondaryLevel, primaryFormatOverride, secondaryFormatOverride);
      } else {
        renderBandAxis(g, scale, primaryLevel, secondaryLevel, primaryFormatOverride, secondaryFormatOverride);
      }
    });
  }

  // -----------------------------
  // TIME SCALE RENDERER
  // -----------------------------
  function renderTimeAxis(g, scale, primaryLevel, secondaryLevel, primaryFormatOverride, secondaryFormatOverride) {
    const [start, end] = scale.domain();

    const ticks = primaryLevel.interval.range(
      primaryLevel.interval.floor(start),
      end
    );

    const timeRanges = buildTimeRanges(
      ticks,
      start,
      end,
      forceFullLastPrimaryUnit ? primaryLevel : null
    );

    renderTimeTicks({
      g,
      scale,
      orient,
      primaryLevel,
      secondaryLevel,
      minorTickSize: tickSize,
      majorTickSize: tickSize * 2.5
    });

    let yOffset = tickPadding;

    renderRangeLabels({
      g,
      scale,
      ranges: timeRanges,
      format: primaryFormatOverride || primaryLevel.format,
      minWidth: minLabelWidth,
      offset: yOffset
    });

    yOffset += 16;

    if (secondaryLevel) {
      renderRangeLabels({
        g,
        scale,
        ranges: buildParentRanges(ticks, secondaryLevel, start, end),
        format: secondaryFormatOverride || secondaryLevel.format,
        minWidth: minLabelWidth * 1.2,
        offset: yOffset,
        bold: true
      });
    }
  }

  // -----------------------------
  // BAND SCALE RENDERER
  // -----------------------------
  function renderBandAxis(g, scale, primaryLevel, secondaryLevel, primaryFormatOverride, secondaryFormatOverride) {
    const domain = scale.domain();

    const bandCenter = d => scale(d) + scale.bandwidth() / 2;
    const sign = orient === "bottom" ? 1 : -1;

    g.selectAll("line")
      .data(domain)
      .join("line")
      .attr("x1", bandCenter)
      .attr("x2", bandCenter)
      .attr("y1", 0)
      .attr("y2", tickSize * sign)
      .attr("stroke", ONScolours.grey20);

    let yOffset = tickSize + tickPadding;

    renderBandLabels({
      g,
      scale,
      domain,
      format: primaryFormatOverride || primaryLevel.format,
      minWidth: minLabelWidth,
      offset: yOffset
    });

    yOffset += 16;

    if (secondaryLevel) {
      drawBandParentBoundaries({
        g,
        scale,
        domain,
        parentLevel: secondaryLevel,
        orient,
        height: yOffset + 14
      });


      renderBandParentLabels({
        g,
        scale,
        domain,
        parentLevel: secondaryLevel,
        format: secondaryFormatOverride || secondaryLevel.format,
        offset: yOffset
      });


    }

  }

  // -----------------------------
  // API
  // -----------------------------
  axis.scale = _ => arguments.length ? (scale = _, axis) : scale;
  axis.orient = _ => arguments.length ? (orient = _, axis) : orient;
  axis.tickSize = _ => arguments.length ? (tickSize = +_, axis) : tickSize;
  axis.tickPadding = _ => arguments.length ? (tickPadding = +_, axis) : tickPadding;

  axis.timeUnit = _ =>
    arguments.length ? (primaryUnitOverride = _, axis) : primaryUnitOverride;

  axis.secondaryTimeUnit = _ =>
    arguments.length ? (secondaryTimeUnit = _, axis) : secondaryTimeUnit;

  axis.tickFormat = _ =>
    arguments.length ? (primaryFormatOverride = _, axis) : primaryFormatOverride;

  axis.secondaryTickFormat = _ =>
    arguments.length ? (secondaryFormatOverride = _, axis) : secondaryFormatOverride;

  axis.yearStartMonth = _ =>
    arguments.length ? (yearStartMonth = +_, axis) : yearStartMonth;

  axis.forceFullLastPrimaryUnit = _ =>
    arguments.length ? (forceFullLastPrimaryUnit = !!_, axis) : forceFullLastPrimaryUnit;

  return axis;


}

export function expandCustomTemporalAxisDomain(scale, {
  timeUnit = null,
  yearStartMonth = 0,
  forceFullLastPrimaryUnit = false
} = {}) {
  if (!scale || getScaleType(scale) !== "time") return scale;

  const currentDomain = cloneTimeDomain(scale.domain());
  const storedBaseDomain = scale[customTemporalAxisBaseDomainKey]
    ? cloneTimeDomain(scale[customTemporalAxisBaseDomainKey])
    : null;
  const baseDomain = storedBaseDomain || currentDomain;
  const hierarchy = buildTimeHierarchy({ yearStartMonth });
  const { primaryLevel } = resolveLevels({
    hierarchy,
    domain: baseDomain,
    scaleType: "time",
    primaryUnitOverride: timeUnit,
    secondaryTimeUnit: "parent"
  });

  if (!storedBaseDomain) {
    scale[customTemporalAxisBaseDomainKey] = cloneTimeDomain(currentDomain);
  } else {
    const expectedExpandedDomain = getExpandedTimeDomain(
      storedBaseDomain,
      primaryLevel,
      true
    );

    if (
      !timeDomainsEqual(currentDomain, storedBaseDomain) &&
      !timeDomainsEqual(currentDomain, expectedExpandedDomain)
    ) {
      scale[customTemporalAxisBaseDomainKey] = cloneTimeDomain(currentDomain);
    }
  }

  const resolvedBaseDomain = cloneTimeDomain(scale[customTemporalAxisBaseDomainKey]);
  const nextDomain = getExpandedTimeDomain(
    resolvedBaseDomain,
    primaryLevel,
    forceFullLastPrimaryUnit
  );

  scale.domain(nextDomain);

  return scale;
}



export function prefixYearFormatter(d, yearStartMonth, prefix) {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();

  const fyStartYear = m >= yearStartMonth ? y : y - 1;
  const fyEndYear = fyStartYear + 1;

  return `${prefix}${fyStartYear}/${String(fyEndYear).slice(-2)}`;
}

export function quarterYearFormatter(d, yearStartMonth = 0) {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const q = Math.floor(((m - yearStartMonth + 12) % 12) / 3) + 1
  return `Q${q} ${y}`
}

function sampleSvgPathByPixel(pathElement, totalWidth, sampleStep = 0.5) {
  const totalLength = pathElement.getTotalLength();
  const yRanges = new Map();

  const addPointToRange = ({ x, y }) => {
    const xPixel = Math.round(x);
    if (xPixel < 0 || xPixel > Math.ceil(totalWidth)) return;

    const existing = yRanges.get(xPixel);
    if (!existing) {
      yRanges.set(xPixel, { minY: y, maxY: y });
      return;
    }

    existing.minY = Math.min(existing.minY, y);
    existing.maxY = Math.max(existing.maxY, y);
  };

  for (let length = 0; length <= totalLength; length += sampleStep) {
    addPointToRange(pathElement.getPointAtLength(length));
  }

  addPointToRange(pathElement.getPointAtLength(totalLength));

  return yRanges;
}

function buildCiBandPixelSpans({
  svgNode,
  data,
  category,
  xScale,
  yScale,
  curveType,
  xAccessor,
  sampleStep,
}) {
  const defined = (d) =>
    d[`${category}_lowerCI`] !== null &&
    d[`${category}_upperCI`] !== null;

  const curve = d3[curveType] || d3.curveLinear;
  const makeBoundaryPath = (key) =>
    d3
      .line()
      .x((d) => xScale(xAccessor(d)))
      .y((d) => yScale(d[key]))
      .defined(defined)
      .curve(curve)
      .context(null)(data);

  const upperPath = makeBoundaryPath(`${category}_upperCI`);
  const lowerPath = makeBoundaryPath(`${category}_lowerCI`);

  if (!upperPath || !lowerPath) return new Map();

  const upperPathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const lowerPathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");

  upperPathElement.setAttribute("d", upperPath);
  lowerPathElement.setAttribute("d", lowerPath);
  svgNode.appendChild(upperPathElement);
  svgNode.appendChild(lowerPathElement);

  try {
    const width =
      typeof xScale.range === "function" ? Math.max(...xScale.range()) : 0;
    const upperRanges = sampleSvgPathByPixel(upperPathElement, width, sampleStep);
    const lowerRanges = sampleSvgPathByPixel(lowerPathElement, width, sampleStep);
    const xPixels = new Set([...upperRanges.keys(), ...lowerRanges.keys()]);
    const bandSpans = new Map();

    xPixels.forEach((xPixel) => {
      const upperRange = upperRanges.get(xPixel);
      const lowerRange = lowerRanges.get(xPixel);
      if (!upperRange || !lowerRange) return;

      bandSpans.set(xPixel, {
        topY: Math.min(
          upperRange.minY,
          upperRange.maxY,
          lowerRange.minY,
          lowerRange.maxY
        ),
        bottomY: Math.max(
          upperRange.minY,
          upperRange.maxY,
          lowerRange.minY,
          lowerRange.maxY
        ),
      });
    });

    return bandSpans;
  } finally {
    upperPathElement.remove();
    lowerPathElement.remove();
  }
}

export function getCiAreaOverlapFlags({
  svgNode,
  data,
  categories,
  xScale,
  yScale,
  curveType = "curveLinear",
  xAccessor = (d) => d.date,
  sampleStep = 0.5,
  overlapThresholdPx = 0.5,
}) {
  const overlapFlags = Object.fromEntries(categories.map((category) => [category, false]));

  if (categories.length < 2) {
    return overlapFlags;
  }

  const bandSpansByCategory = new Map(
    categories.map((category) => [
      category,
      buildCiBandPixelSpans({
        svgNode,
        data,
        category,
        xScale,
        yScale,
        curveType,
        xAccessor,
        sampleStep,
      }),
    ])
  );

  for (let i = 0; i < categories.length; i += 1) {
    for (let j = i + 1; j < categories.length; j += 1) {
      const categoryA = categories[i];
      const categoryB = categories[j];
      const spansA = bandSpansByCategory.get(categoryA);
      const spansB = bandSpansByCategory.get(categoryB);

      if (!spansA?.size || !spansB?.size) continue;

      const [smallerSpans, largerSpans] =
        spansA.size <= spansB.size ? [spansA, spansB] : [spansB, spansA];

      let hasOverlap = false;

      for (const [xPixel, spanA] of smallerSpans.entries()) {
        const spanB = largerSpans.get(xPixel);
        if (!spanB) continue;

        const overlapHeight =
          Math.min(spanA.bottomY, spanB.bottomY) -
          Math.max(spanA.topY, spanB.topY);

        if (overlapHeight > overlapThresholdPx) {
          overlapFlags[categoryA] = true;
          overlapFlags[categoryB] = true;
          hasOverlap = true;
          break;
        }
      }

      if (hasOverlap) continue;
    }
  }

  return overlapFlags;
}

// Helper to generate x-axis ticks for both date and numeric axes
export function getXAxisTicks({ data, xDataType, size, config }) {
  let ticks = [];
  const method = config.xAxisTickMethod || "interval";
  if (xDataType === "date") {
    const start = data[0].date;
    const end = data[data.length - 1].date;
    if (method === "total") {
      const count = config.xAxisTickCount ? config.xAxisTickCount[size] : 5;
      ticks = d3.scaleTime().domain([start, end]).ticks(count);
    } else if (method === "interval") {
      const interval = config.xAxisTickInterval || {
        unit: "year",
        step: { sm: 1, md: 1, lg: 1 },
      };
      const step =
        typeof interval.step === "object" ? interval.step[size] : interval.step;
      let d3Interval;
      switch (interval.unit) {
        case "year":
          d3Interval = d3.timeYear.every(step);
          break;
        case "month":
          d3Interval = d3.timeMonth.every(step);
          break;
        case "quarter":
          d3Interval = d3.timeMonth.every(step * 3);
          break;
        case "day":
          d3Interval = d3.timeDay.every(step);
          break;
        default:
          d3Interval = d3.timeYear.every(1);
      }
      ticks = d3Interval.range(start, d3.timeDay.offset(end, 1));
    }
    if (!Array.isArray(ticks)) ticks = [];
    if (config.addFirstDate && !ticks.some((t) => +t === +start)) {
      ticks.unshift(start);
    }
    if (config.addFinalDate && !ticks.some((t) => +t === +end)) {
      ticks.push(end);
    }
  } else {
    // Numeric axis
    if (method === "total") {
      const count =
        config.xAxisTickCount && config.xAxisTickCount[size]
          ? config.xAxisTickCount[size]
          : 5;
      const extent = d3.extent(data, (d) => d.date);
      ticks = d3.ticks(extent[0], extent[1], count);
    } else if (method === "interval") {
      const interval = config.xAxisTickInterval || {
        unit: "number",
        step: { sm: 1, md: 1, lg: 1 },
      };
      const step =
        typeof interval.step === "object" ? interval.step[size] : interval.step;
      const extent = d3.extent(data, (d) => d.date);
      let current = extent[0];
      while (current <= extent[1]) {
        ticks.push(current);
        current += step;
      }
    }
    if (!Array.isArray(ticks)) ticks = [];
    if (config.addFirstDate && !ticks.some((t) => t === data[0].date)) {
      ticks.unshift(data[0].date);
    }
    if (
      config.addFinalDate &&
      !ticks.some((t) => t === data[data.length - 1].date)
    ) {
      ticks.push(data[data.length - 1].date);
    }
  }
  // Remove duplicates and sort
  ticks = Array.from(new Set(ticks.map((t) => +t)))
    .sort((a, b) => a - b)
    .map((t) => (xDataType === "date" ? new Date(t) : t));
  return ticks;
}

export function removeSpaces(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, ""); // remove spaces, punctuation, etc.
}


// Adapted from https://github.com/jtrim-ons/accurate-beeswarm-plot
export class AccurateBeeswarm {
  constructor(items, radius, xFun) {
    this.items = items;
    this.diameter = radius * 2;
    this.diameterSq = this.diameter * this.diameter;
    this.xFun = xFun;
    this.tieBreakFn = (x) => x;
    this._oneSided = false;
  }

  withTiesBrokenRandomly() {
    this.tieBreakFn = this._sfc32(0x9e3779b9, 0x243f6a88, 0xb7e15162, 1);
    return this;
  }

  withTiesBrokenByArrayOrder() {
    this.tieBreakFn = (x, i) => i;
    return this;
  }

  oneSided() {
    this._oneSided = true;
    return this;
  }

  calculateYPositions() {
    const all = this.items
      .map((d, i) => ({
        datum: d,
        originalIndex: i,
        x: this.xFun(d),
        y: null,
        placed: false,
        minPositiveY: 0,
        maxNegativeY: 0,
        score: 0,
        bestPosition: 0,
        heapPos: -1,
      }))
      .sort((a, b) => a.x - b.x);

    all.forEach((d, i) => {
      d.index = i;
    });

    const tieBreakFn = this.tieBreakFn;
    all.forEach((d) => {
      d.tieBreaker = tieBreakFn(d.x, d.originalIndex);
    });

    const pq = new AccurateBeeswarmPriorityQueue();
    pq.push(...all);

    while (!pq.isEmpty()) {
      const item = pq.pop();
      item.placed = true;
      item.y = item.bestPosition;
      this._updateYBounds(item, all, pq);
    }

    all.sort((a, b) => a.originalIndex - b.originalIndex);
    return all.map((d) => ({ datum: d.datum, x: d.x, y: d.y }));
  }

  // Random number generator: https://stackoverflow.com/a/47593316
  _sfc32(a, b, c, d) {
    const rng = function () {
      a >>>= 0;
      b >>>= 0;
      c >>>= 0;
      d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = c + (c << 3) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };

    for (let i = 0; i < 10; i++) {
      rng();
    }

    return rng;
  }

  _updateYBounds(item, all, pq) {
    for (const step of [-1, 1]) {
      let xDist;
      for (
        let i = item.index + step;
        i >= 0 &&
        i < all.length &&
        (xDist = Math.abs(item.x - all[i].x)) < this.diameter;
        i += step
      ) {
        const other = all[i];
        if (other.placed) {
          continue;
        }

        const yDist = Math.sqrt(this.diameterSq - xDist * xDist);
        other.minPositiveY = Math.max(other.minPositiveY, item.y + yDist);

        const prevScore = other.score;
        other.score = other.minPositiveY;
        other.bestPosition = other.minPositiveY;

        if (!this._oneSided) {
          other.maxNegativeY = Math.min(other.maxNegativeY, item.y - yDist);
          if (-other.maxNegativeY < other.score) {
            other.score = -other.maxNegativeY;
            other.bestPosition = other.maxNegativeY;
          }
        }

        if (other.score > prevScore) {
          pq.deprioritise(other);
        }
      }
    }
  }
}

class AccurateBeeswarmPriorityQueue {
  parent(i) {
    return ((i + 1) >>> 1) - 1;
  }

  left(i) {
    return (i << 1) + 1;
  }

  right(i) {
    return (i + 1) << 1;
  }

  constructor() {
    this.TOP = 0;
    this._heap = [];
  }

  size() {
    return this._heap.length;
  }

  isEmpty() {
    return this.size() === 0;
  }

  peek() {
    return this._heap[this.TOP];
  }

  push(...values) {
    values.forEach((value) => {
      value.heapPos = this.size();
      this._heap.push(value);
      this._siftUp();
    });
    return this.size();
  }

  pop() {
    const poppedValue = this.peek();
    const bottom = this.size() - 1;
    if (bottom > this.TOP) {
      this._swap(this.TOP, bottom);
    }
    this._heap.pop();
    this._siftDown();
    return poppedValue;
  }

  // Caution: this only works if new priority is <= old one.
  deprioritise(item) {
    this._siftDown(item.heapPos);
  }

  _greater(i, j) {
    const a = this._heap[i];
    const b = this._heap[j];
    if (a.score < b.score) {
      return true;
    }
    if (a.score > b.score) {
      return false;
    }
    return a.tieBreaker < b.tieBreaker;
  }

  _swap(i, j) {
    const tmp = this._heap[i];
    this._heap[i] = this._heap[j];
    this._heap[j] = tmp;
    this._heap[i].heapPos = i;
    this._heap[j].heapPos = j;
  }

  _siftUp() {
    let node = this.size() - 1;
    while (node > this.TOP && this._greater(node, this.parent(node))) {
      this._swap(node, this.parent(node));
      node = this.parent(node);
    }
  }

  _siftDown(node = this.TOP) {
    let l;
    let r;
    const sz = this.size();
    while (
      ((l = this.left(node)),
      (r = this.right(node)),
      (l < sz && this._greater(l, node)) || (r < sz && this._greater(r, node)))
    ) {
      const maxChild = r < sz && this._greater(r, l) ? r : l;
      this._swap(node, maxChild);
      node = maxChild;
    }
  }
}

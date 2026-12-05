import { initialise, wrap, addSvg, addAxisLabel, addSource, createDirectLabels, getXAxisTicks, calculateAutoBounds, customTemporalAxis, drawIndexedLegendShape, drawIndexedLineEndMarker, expandCustomTemporalAxisDomain, raisePointMarkers } from "../lib/helpers.js";

let graphic = d3.select('#graphic');
let legend = d3.select('#legend');
let graphicData, size;

let pymChild = null;

function drawGraphic() {

	//Set up some of the basics and return the size value ('sm', 'md' or 'lg')
	size = initialise(size, config);
	const aspectRatio = config.aspectRatio[size]

	// Define the dimensions and margin, width and height of the chart.
	let margin = config.margin[size];
	let chartWidth = parseInt(graphic.style('width')) - margin.left - margin.right;
	let height = (aspectRatio[1] / aspectRatio[0]) * chartWidth;

	// Get categories from the keys used in the stack generator
	const categories = Object.keys(graphicData[0]).filter((k) => k !== 'date');

	let xDataType;

	if (Object.prototype.toString.call(graphicData[0].date) === '[object Date]') {
		xDataType = 'date';
	} else {
		xDataType = 'numeric';
	}

	// Define the x and y scales

	let x;

	if (xDataType == 'date') {
		x = d3.scaleTime()
			.domain(d3.extent(graphicData, (d) => d.date))
			.range([0, chartWidth]);

		if (config.labelSpans.enabled === true) {
			expandCustomTemporalAxisDomain(x, {
				timeUnit: config.labelSpans.timeUnit,
				forceFullLastPrimaryUnit: config.labelSpans.forceFullLastPrimaryUnit === true
			});
		}
	} else {
		x = d3.scaleLinear()
			.domain(d3.extent(graphicData, (d) => +d.date))
			.range([0, chartWidth]);
	}

	const y = d3
		.scaleLinear()
		.range([height, 0]);

	// Calculate Y-axis bounds based on data and config
	const { minY, maxY } = calculateAutoBounds(graphicData, config);

	y.domain([minY, maxY]);

	// Create an SVG element
	const svg = addSvg({
		svgParent: graphic,
		chartWidth: chartWidth,
		height: height + margin.top + margin.bottom,
		margin: margin
	})

	// create lines and circles for each category
	const labelData = [];
	categories.forEach(function (category, index) {
		const lineGenerator = d3
			.line()
			.x((d) => x(d.date))
			.y((d) => y(d[category]))
			.defined(d => d[category] !== null && d[category] !== undefined && d[category] !== "")
			.curve(d3[config.lineCurveType])
			.context(null);

		const gapLineStyle = (config.gapLineStyle || 'dashed').toLowerCase();
		const gapDasharray = gapLineStyle === 'dashed'
			? '6,4'
			: gapLineStyle === 'dotted'
				? '1,4'
				: null;
		const gapSegments = [];
		let prevValidIndex = null;
		if (gapLineStyle !== 'none') {
			for (let i = 0; i < graphicData.length; i++) {
				const value = graphicData[i][category];
				const isValid = value !== null && value !== undefined && value !== "";
				if (isValid) {
					if (prevValidIndex !== null && i - prevValidIndex > 1) {
						gapSegments.push([graphicData[prevValidIndex], graphicData[i]]);
					}
					prevValidIndex = i;
				}
			}
		}

		svg
			.append('path')
			.datum(graphicData)
			.attr('fill', 'none')
			.attr('stroke', config.colourPalette[index % config.colourPalette.length])
			.attr('stroke-width', 3)
			.attr('d', lineGenerator)
			.style('stroke-linejoin', 'round')
			.style('stroke-linecap', 'round');

		if (gapLineStyle !== 'none' && gapSegments.length) {
			const gapLineGenerator = d3
				.line()
				.x((d) => x(d.date))
				.y((d) => y(d[category]))
				.curve(d3[config.lineCurveType])
				.context(null);

			const gapLines = svg
				.selectAll(`path.gap-line-${index}`)
				.data(gapSegments)
				.enter()
				.append('path')
				.attr('class', `gap-line gap-line-${index}`)
				.attr('fill', 'none')
				.attr('stroke', config.colourPalette[index % config.colourPalette.length])
				.attr('stroke-width', 3)
				.attr('d', (d) => gapLineGenerator(d))
				.style('stroke-linejoin', 'round')
				.style('stroke-linecap', 'round');

			if (gapDasharray) {
				gapLines.style('stroke-dasharray', gapDasharray);
			}
		}

			// Add point markers if enabled in config
			if (config.addPointMarkers) {
				const points = graphicData.filter(d => d[category] !== null && d[category] !== undefined);
				svg.selectAll(`circle.point-marker-${index}`)
					.data(points)
					.enter()
					.append('circle')
					.attr('cx', d => x(d.date))
					.attr('cy', d => y(d[category]))
					.attr('r', 4)
					.attr('class', `point-marker point-marker-${index}`)
					.style('fill', config.colourPalette[index % config.colourPalette.length])
			}

			const lastDatum = graphicData[graphicData.length - 1];
			if (lastDatum[category] === null || (config.drawLegend === true || (config.drawLegend === 'auto' && size === 'sm'))) return;
			const label = svg.append('text')
				.attr('class', 'directLineLabel')
				.attr('x', x(lastDatum.date) + 10)
				.attr('y', y(lastDatum[category]))
				.attr('dy', '.35em')
				.attr('text-anchor', 'start')
				.attr('fill', config.colourPalette[index % config.colourPalette.length])
				.text(category)
				.call(wrap, margin.right - 10);
			const bbox = label.node().getBBox();
			labelData.push({
				node: label,
				x: x(lastDatum.date) + 10,
				y: y(lastDatum[category]),
				originalY: y(lastDatum[category]),
				height: bbox.height,
				category: category
			});

	});

	if (config.addEndMarkers === true || (config.addEndMarkers === 'auto' && size === 'sm')) {
		const markerData = categories.map((category, index) => {
			// Find last valid datum for this category
			const lastDatum = [...graphicData].reverse().find(d => d[category] != null && d[category] !== "");
			return lastDatum ? {
				category: category,
				index: index,
				x: x(lastDatum.date),
				y: y(lastDatum[category]),
				color: config.colourPalette[index % config.colourPalette.length]
			} : null;
		}).filter(d => d); // Remove null entries

		markerData.forEach(d => {
			drawIndexedLineEndMarker({
				svg,
				index: d.index,
				color: d.color,
				x: d.x,
				y: d.y,
				size: 4,
				diamondSize: 7,
			});
		});
	}


	// size === 'sm'
	if (config.drawLegend === true || (config.drawLegend === 'auto' && size === 'sm')) {
		legend.selectAll("*").remove()

		// Set up the legend
		let legenditem = legend
			.selectAll('div.legend--item')
			.data(categories.map((c, i) => [c, config.colourPalette[i % config.colourPalette.length], i]))
			.enter()
			.append('div')
			.attr('class', 'legend--item');

		legenditem.each(function(d, i) {
			const item = d3.select(this);
			const useLines = config.addEndMarkers === false;
			const svg = item.append('svg')
				.attr('width', useLines ? 20 : 14)
				.attr('height', 14)
				.attr('viewBox', useLines ? '0 0 20 12' : '0 0 12 12')
				.attr('class', 'legend--icon')
				.style('overflow', 'visible');

			drawIndexedLegendShape({
				svg,
				index: d[2],
				color: d[1],
				size: 4,
				diamondSize: 7,
				useLines: useLines,
			});
		});

		legenditem
			.append('div')
			.append('p')
			.attr('class', 'legend--text')
			.html(function (d) {
				return d[0];
			});
	} else {
		const directLabels = config.directLabels || {};
		createDirectLabels({
			categories: categories,
			data: graphicData,
			svg: svg,
			xScale: x,
			yScale: y,
			margin: margin,
			chartHeight: height,
			config: config,
			options: {
				labelLocation: directLabels.labelLocation ?? 'lastPoint',
				minSpacing: directLabels.minSpacing ?? 12,
				minLabelOffset: directLabels.minLabelOffset ?? 5,
				labelGap: directLabels.gap ?? 10,
				labelGapWithLeaderLines: directLabels.gapWithLeaderLines ?? (directLabels.gap ?? 10),
				useLeaderLines: directLabels.useLeaderLines ?? true,
				leaderLineStyle: directLabels.leaderLineStyle ?? 'dashed',
				leaderLineColourMode: directLabels.leaderLineColourMode ?? 'series',
				leaderLineMonoColour: directLabels.leaderLineMonoColour ?? '#707070',
				leaderLineElbowOffset: directLabels.leaderLineElbowOffset ?? 10,
				leaderLineEndGap: directLabels.leaderLineEndGap ?? 2
			}
		});
	}

	raisePointMarkers(svg);

	// add grid lines to y axis
	svg
		.append('g')
		.attr('class', 'grid')
		.call(
			d3
				.axisLeft(y)
				.ticks(config.yAxisTicks[size])
				.tickSize(-chartWidth)
				.tickFormat('')
		)
		.lower();

	d3.selectAll('g.tick line')
		.each(function (e) {
			if (e == config.zeroLine) {
				d3.select(this).attr('class', 'zero-line');
			}
		})


	let xAxisGenerator;

	if (config.labelSpans.enabled === true) {
		xAxisGenerator = customTemporalAxis(x)
			.timeUnit(config.labelSpans.timeUnit)
			.secondaryTimeUnit(config.labelSpans.secondaryTimeUnit)
			.forceFullLastPrimaryUnit(config.labelSpans.forceFullLastPrimaryUnit === true);

	} else {
		xAxisGenerator = d3
			.axisBottom(x)
			.tickValues(
				getXAxisTicks({
					data: graphicData,
					xDataType,
					size,
					config
				})
			)
			.tickFormat(
				(d) =>
					xDataType == 'date' ?
						d3.timeFormat(config.xAxisTickFormat[size])(d) :
						d3.format(config.xAxisNumberFormat)(d)
			);
	}

	svg
		.append('g')
		.attr('class', 'x axis')
		.attr('transform', `translate(0, ${height})`)
		.call(xAxisGenerator); 

	// Add the y-axis
	svg
		.append('g')
		.attr('class', 'y axis numeric')
		.call(d3.axisLeft(y).ticks(config.yAxisTicks[size])
			.tickFormat(d3.format(config.yAxisNumberFormat))
			.tickSize(0));



	// This does the y-axis label
	addAxisLabel({
		svgContainer: svg,
		xPosition: 5 - margin.left,
		yPosition: -15,
		text: config.yAxisLabel,
		textAnchor: "start",
		wrapWidth: chartWidth
	});

	// This does the x-axis label
	addAxisLabel({
		svgContainer: svg,
		xPosition: chartWidth,
		yPosition: height + margin.bottom - 25,
		text: config.xAxisLabel,
		textAnchor: "end",
		wrapWidth: chartWidth
	});

	//create link to source
	addSource('source', config.sourceText);

	//use pym to calculate chart dimensions
	if (pymChild) {
		pymChild.sendHeight();
	}

}

// Load the data
d3.csv(config.graphicDataURL).then((rawData) => {
	graphicData = rawData.map((d) => {
		if (d3.utcParse(config.dateFormat)(d.date) !== null) {
			return {
				date: d3.utcParse(config.dateFormat)(d.date),
				...Object.entries(d)
					.filter(([key]) => key !== 'date')
					.map(([key, value]) => [key, value == "" ? null : +value]) // Checking for missing values so that they can be separated from zeroes
					.reduce((acc, [key, value]) => ({ ...acc, [key]: value }), {})
			}
		} else {
			return {
				date: (+d.date),
				...Object.entries(d)
					.filter(([key]) => key !== 'date')
					.map(([key, value]) => [key, value == "" ? null : +value]) // Checking for missing values so that they can be separated from zeroes
					.reduce((acc, [key, value]) => ({ ...acc, [key]: value }), {})
			}
		}
	});

	// Use pym to create an iframed chart dependent on specified variables
	pymChild = new pym.Child({
		renderCallback: drawGraphic
	});

});

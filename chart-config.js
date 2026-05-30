/**
 * iLedger - Premium Charting configurations using Chart.js
 */

let assetChartInstance = null;
let categoryChartInstance = null;
let groupChartInstance = null;

/**
 * Initialize or Update the Asset Trend Line/Area Chart
 * @param {HTMLCanvasElement} canvas 
 * @param {Array} labels - X-axis labels (e.g., dates)
 * @param {Array} data - Asset values over time
 * @param {boolean} isDark - Current theme mode
 */
function updateAssetTrendChart(canvas, labels, data, isDark) {
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    // Create soft gradient for Apple-like Area Chart fill
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height || 180);
    if (isDark) {
        gradient.addColorStop(0, 'rgba(10, 132, 255, 0.4)');
        gradient.addColorStop(1, 'rgba(10, 132, 255, 0.0)');
    } else {
        gradient.addColorStop(0, 'rgba(0, 122, 255, 0.25)');
        gradient.addColorStop(1, 'rgba(0, 122, 255, 0.0)');
    }

    const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';
    const textColor = isDark ? '#aeaeb2' : '#8e8e93';
    const lineColor = isDark ? '#0a84ff' : '#007aff';

    const chartData = {
        labels: labels.length > 0 ? labels : ['기록 없음'],
        datasets: [{
            label: '자산 추이',
            data: data.length > 0 ? data : [0],
            borderColor: lineColor,
            borderWidth: 3,
            pointBackgroundColor: lineColor,
            pointBorderColor: isDark ? '#1c1c1e' : '#ffffff',
            pointBorderWidth: 2,
            pointRadius: labels.length > 1 ? 3 : 5,
            pointHoverRadius: 6,
            fill: true,
            backgroundColor: gradient,
            tension: 0.4 // Soft curve
        }]
    };

    const config = {
        type: 'line',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false // We use our own header/legend
                },
                tooltip: {
                    backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                    titleColor: isDark ? '#ffffff' : '#000000',
                    bodyColor: isDark ? '#ffffff' : '#000000',
                    titleFont: { family: '-apple-system', weight: 'bold' },
                    bodyFont: { family: '-apple-system' },
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                    borderWidth: 1,
                    displayColors: false,
                    callbacks: {
                        label: function(context) {
                            return ' 자산: ₩' + context.parsed.y.toLocaleString();
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: textColor,
                        font: { size: 10, family: '-apple-system' }
                    }
                },
                y: {
                    grid: {
                        color: gridColor,
                        drawBorder: false
                    },
                    ticks: {
                        color: textColor,
                        font: { size: 10, family: '-apple-system' },
                        callback: function(value) {
                            if (value >= 10000) {
                                return (value / 10000).toLocaleString() + '만';
                            }
                            return value.toLocaleString();
                        }
                    }
                }
            }
        }
    };

    if (assetChartInstance) {
        assetChartInstance.destroy();
    }
    
    assetChartInstance = new Chart(ctx, config);
}

/**
 * Initialize or Update the Group (Fixed vs Variable) Doughnut Chart
 */
function updateGroupBreakdownChart(canvas, groups, data, colors, isDark) {
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    const chartData = {
        labels: groups.length > 0 ? groups : ['내역 없음'],
        datasets: [{
            data: data.length > 0 ? data : [1],
            backgroundColor: colors.length > 0 ? colors : [isDark ? '#2c2c2e' : '#e5e5ea'],
            borderWidth: isDark ? 2 : 1,
            borderColor: isDark ? '#1c1c1e' : '#ffffff',
            hoverOffset: 4
        }]
    };

    const config = {
        type: 'doughnut',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%', // Thin elegant ring
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    enabled: data.length > 0,
                    backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                    titleColor: isDark ? '#ffffff' : '#000000',
                    bodyColor: isDark ? '#ffffff' : '#000000',
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            return ' 지출: ₩' + val.toLocaleString();
                        }
                    }
                }
            }
        }
    };

    if (groupChartInstance) {
        groupChartInstance.destroy();
    }

    groupChartInstance = new Chart(ctx, config);
}

/**
 * Initialize or Update the Category Breakdown Doughnut Chart
 * @param {HTMLCanvasElement} canvas 
 * @param {Array} categories - Category names
 * @param {Array} data - Expenditure values per category
 * @param {Array} colors - Colors matching the categories
 * @param {boolean} isDark - Theme mode
 */
function updateCategoryBreakdownChart(canvas, categories, data, colors, isDark) {
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    
    const chartData = {
        labels: categories.length > 0 ? categories : ['내역 없음'],
        datasets: [{
            data: data.length > 0 ? data : [1],
            backgroundColor: colors.length > 0 ? colors : [isDark ? '#2c2c2e' : '#e5e5ea'],
            borderWidth: isDark ? 2 : 1,
            borderColor: isDark ? '#1c1c1e' : '#ffffff',
            hoverOffset: 4
        }]
    };

    const config = {
        type: 'doughnut',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%', // Thin elegant ring
            plugins: {
                legend: {
                    display: false // We render custom HTML legends below
                },
                tooltip: {
                    enabled: data.length > 0, // Disable if empty
                    backgroundColor: isDark ? '#2c2c2e' : '#ffffff',
                    titleColor: isDark ? '#ffffff' : '#000000',
                    bodyColor: isDark ? '#ffffff' : '#000000',
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            return ' 지출: ₩' + val.toLocaleString();
                        }
                    }
                }
            }
        }
    };

    if (categoryChartInstance) {
        categoryChartInstance.destroy();
    }

    categoryChartInstance = new Chart(ctx, config);
}

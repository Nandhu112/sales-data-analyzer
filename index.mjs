import fs from "fs/promises";

class SalesAnalyzer {
    constructor() {
        this.totalSales = 0;
        this.monthlySales = new Map();
        this.productSalesData = new Map();
        this.topSellingProductByMonth = new Map();
        this.topRevenueProductByMonth = new Map();
        this.errors = [];
    }

    /**
     * Fetches, parses, and processes the CSV data to populate class properties.
     */
    async initialize(filePath) {
        try {
            const raw = await fs.readFile(filePath, "utf-8");
            const rows = raw
                .split(/\r?\n/)
                .map(r => r.trim())
                .filter(Boolean);

            rows.shift(); // Remove header

            rows.forEach((row, index) => {
                const cols = row.split(",");
                const date = cols[0];
                const sku = cols[1];
                const unitPrice = Number(cols[2]);
                const quantity = Number(cols[3]);
                const totalPrice = Number(cols[4]);
                const rowNumber = index + 2;

                if (this.#validateRow(rowNumber, date, quantity, unitPrice, totalPrice, sku)) {
                    this.#processRow(date, sku, quantity, totalPrice);
                }
            });
        } catch (error) {
            throw new Error(`Failed to initialize data: ${error.message}`);
        }
    }

    /* ---------- INTERNAL HELPERS ---------- */

    #validateRow(rowNumber, date, quantity, unitPrice, totalPrice, sku) {
        let isValid = true;
        if (
            !date ||
            sku === "" ||
            Number.isNaN(unitPrice) ||
            Number.isNaN(quantity) ||
            Number.isNaN(totalPrice)
        ) {
            this.errors.push({ row: rowNumber, error: "Invalid or missing fields" });
            isValid = false;
        }
        if (Number.isNaN(Date.parse(date))) {
            this.errors.push({ row: rowNumber, error: "Malformed Date" });
            isValid = false;
        }
        if (quantity < 1) {
            this.errors.push({ row: rowNumber, error: "Quantity < 1" });
            isValid = false;
        }
        if (unitPrice < 0 || totalPrice < 0) {
            this.errors.push({ row: rowNumber, error: "Negative Price detected" });
            isValid = false;
        }
        if (Number((unitPrice * quantity).toFixed(2)) !== Number(totalPrice.toFixed(2))) {
            this.errors.push({ row: rowNumber, error: "UnitPrice * Quantity != TotalPrice" });
            isValid = false;
        }
        return isValid;
    }

    #processRow(date, sku, quantity, totalPrice) {
        const month = date.slice(0, 7);
        this.totalSales += totalPrice;

        // Monthly Totals
        this.monthlySales.set(month, (this.monthlySales.get(month) || 0) + totalPrice);

        // Product deep data
        if (!this.productSalesData.has(sku)) this.productSalesData.set(sku, new Map());
        const skuData = this.productSalesData.get(sku);

        if (!skuData.has(month)) {
            skuData.set(month, { totalSale: 0, totalRevenue: 0, min: Infinity, max: -Infinity, orderCount: 0 });
        }

        const stats = skuData.get(month);
        stats.totalSale += quantity;
        stats.totalRevenue += totalPrice;
        stats.min = Math.min(stats.min, quantity);
        stats.max = Math.max(stats.max, quantity);
        stats.orderCount++;

        // Update Top Selling/Revenue tracking
        this.#updateTopTrackers(month, sku, stats);
    }

    #updateTopTrackers(month, sku, stats) {
        // Top Quantity
        const currentTopQty = this.topSellingProductByMonth.get(month) || { quantity: 0 };
        if (stats.totalSale > currentTopQty.quantity) {
            this.topSellingProductByMonth.set(month, { sku, quantity: stats.totalSale });
        }

        // Top Revenue
        const currentTopRev = this.topRevenueProductByMonth.get(month) || { revenue: 0 };
        if (stats.totalRevenue > currentTopRev.revenue) {
            this.topRevenueProductByMonth.set(month, { sku, revenue: stats.totalRevenue });
        }
    }

    /* ---------- REPORTING METHODS ---------- */

    printTotalSales() {
        console.log(`\nTotal Sales: ${this.totalSales.toFixed(2)}`);
    }

    printMonthlyTotals() {
        console.log("\nMonth-wise Sales Totals:");
        for (const [month, sales] of this.monthlySales) {
            console.log(`${month} → ${sales.toFixed(2)}`);
        }
    }

    printPopularItems() {
        console.log("\nMost Popular Item Each Month:");
        for (const [month, data] of this.topSellingProductByMonth) {
            const productData = this.productSalesData.get(data.sku).get(month);
            const avg = productData.totalSale / productData.orderCount;
            console.log(`${month} → ${data.sku} (${data.quantity})`);
            console.log(`   Min:${productData.min} Max:${productData.max} Avg:${avg.toFixed(2)}`);
        }
    }

    printRevenueLeaders() {
        console.log("\nItems Generating Most Revenue Each Month:");
        for (const [month, data] of this.topRevenueProductByMonth) {
            console.log(`${month} → ${data.sku} (${data.revenue.toFixed(2)})`);
        }
    }

    printGrowthReport() {
        console.log("\nMonth-to-Month Growth Per Item:");
        for (const [sku, monthsData] of this.productSalesData) {
            const months = Array.from(monthsData.keys()).sort();
            for (let i = 1; i < months.length; i++) {
                const prevRev = monthsData.get(months[i - 1]).totalRevenue;
                const currRev = monthsData.get(months[i]).totalRevenue;
                const growth = prevRev === 0 ? "N/A" : (((currRev - prevRev) / prevRev) * 100).toFixed(2) + "%";
                console.log(`${sku}: ${months[i - 1]} → ${months[i]} = ${growth}`);
            }
        }
    }

    printErrors() {
        if (this.errors.length > 0) {
            console.log("\nValidation Errors:");
            console.table(this.errors);
        }
    }

    generateFullReport() {
        this.printTotalSales();
        this.printMonthlyTotals();
        this.printPopularItems();
        this.printRevenueLeaders();
        this.printGrowthReport();
        this.printErrors();
    }
}

/**
 * Main function to orchestrate the process
 */
async function main() {
    const analyzer = new SalesAnalyzer();

    console.log("Processing data...");
    await analyzer.initialize("data.csv");

    analyzer.generateFullReport();
}

main().catch(console.error);

/*
1. Most complex part
The most complex part of this assignment was selecting the appropriate data structures. 
Since the problem statement did not specify whether to prioritize time or space complexity, 
I designed a solution that balances both. By using Maps and basic data structures, 
the dataset can be processed in a single pass while efficiently supporting all required reports such as total sales, 
monthly totals, popular items, and growth calculations.

2. Possible bug
A possible bug could occur if the CSV file contains malformed rows, missing fields, 
or unexpected characters such as trailing carriage returns. To prevent incorrect calculations, 
validation checks were implemented for date format, negative values, and incorrect total price calculations. 
Invalid rows are logged and excluded from the analysis.

3. Performance
The solution processes the dataset in a single pass with O(n) time complexity. 
Maps are used for aggregations, providing O(1) lookups and updates, which allows efficient grouping and retrieval of data. 
This approach ensures the solution remains efficient even for larger datasets.

*/
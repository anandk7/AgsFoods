/*****************************************************
 * AGS ERP Analytics API v2
 * Expense.gs
 *****************************************************/

function getExpenses(params) {

  params = params || {};

  let rows = getObjects("ExpenseLineItems");

  // -----------------------------
  // Date Range
  // -----------------------------
  rows = filterDateRange(
    rows,
    "Date",
    params.from,
    params.to
  );

  // -----------------------------
  // Month
  // -----------------------------
  rows = filterMonth(
    rows,
    "Date",
    params.month
  );

  // -----------------------------
  // Single Date
  // -----------------------------
  if (params.date) {

    rows = rows.filter(r =>
      formatDate(r.Date) == params.date
    );

  }

  // -----------------------------
  // Category
  // Accepts Category ID or Category Name
  // -----------------------------
  if (params.category) {

    const search = String(params.category).toLowerCase();

    rows = rows.filter(function (r) {

      const categoryId = String(r.CategoryID).toLowerCase();

      const categoryName = String(
        lookupNameCached(
          "CategoryMaster",
          "CategoryID",
          r.CategoryID,
          "CategoryName"
        )
      ).toLowerCase();

      return (
        categoryId === search ||
        categoryName.includes(search)
      );

    });

  }

  // -----------------------------
  // Item
  // -----------------------------
  if (params.item) {

    const search = String(params.item).toLowerCase();

    rows = rows.filter(function (r) {

      const itemId = String(r.ItemID).toLowerCase();

      const itemName = String(
        lookupNameCached(
          "ItemMaster",
          "ItemID",
          r.ItemID,
          "ItemName"
        )
      ).toLowerCase();

      return (
        itemId === search ||
        itemName.includes(search)
      );

    });

  }

  // -----------------------------
  // Vendor
  // -----------------------------
  if (params.vendor) {

    const search = String(params.vendor).toLowerCase();

    rows = rows.filter(function (r) {

      return String(r.VendorName)
        .toLowerCase()
        .includes(search);

    });

  }

  // -----------------------------
  // Payment Mode
  // -----------------------------
  if (params.paymentMode) {

    const search = String(params.paymentMode).toLowerCase();

    rows = rows.filter(function (r) {

      return String(r.PaymentMode)
        .toLowerCase() === search;

    });

  }

  // ---------------------------------
  // LIGHTWEIGHT SUMMARY RESPONSE
  // ---------------------------------

  if (params.type === "summary") {
    return {
      summary: expenseSummary(rows)
    };
  }

  return {

    summary:
      expenseSummary(rows),

    categoryBreakdown:
      groupExpense(
        rows,
        "CategoryID",
        "CategoryMaster",
        "CategoryID",
        "CategoryName"
      ),

    vendorBreakdown:
      groupExpense(rows, "VendorName"),

    itemBreakdown:
      groupExpense(
        rows,
        "ItemID",
        "ItemMaster",
        "ItemID",
        "ItemName"
      ),

    paymentModeBreakdown:
      groupExpense(rows, "PaymentMode"),

    dailyTrend:
      groupExpense(rows, "Date"),

    topExpenseItems:
      topExpenses(rows, "ItemID", 10),

    topVendors:
      topExpenses(rows, "VendorName", 10),

    categoryItemBreakdown:
      groupExpenseByCategoryItem(rows),

    expenseAnalytics:
      expenseAnalytics(rows),

    transactions:
      expenseTransactions(rows)

  };

}


/*****************************************************
 * Summary
 *****************************************************/

function expenseSummary(rows) {

  let totalQty = 0;
  let totalAmount = 0;

  rows.forEach(r => {

    totalQty += toNumber(r.Qty);
    totalAmount += toNumber(r.Amount);

  });

  return {

    totalExpense: totalAmount,

    totalQuantity: totalQty,

    totalRecords: rows.length

  };

}


/*****************************************************
 * Generic Group By
 *****************************************************/

function groupExpense(rows, key, lookupTable, lookupKey, lookupValue) {

  let result = {};

  rows.forEach(r => {

    let value = r[key] || "Unknown";

    if (lookupTable) {
      value = lookupNameCached(
        lookupTable,
        lookupKey,
        value,
        lookupValue
      );
    }

    if (!result[value]) {

      result[value] = {

        qty: 0,
        amount: 0,
        records: 0

      };

    }

    result[value].qty += toNumber(r.Qty);
    result[value].amount += toNumber(r.Amount);
    result[value].records++;

  });

  return result;

}


/*****************************************************
 * Top Expenses
 *****************************************************/

function topExpenses(rows, key, limit) {

  const grouped = groupExpense(rows, key);

  let list = [];

  Object.keys(grouped).forEach(k => {

    list.push({

      name: k,

      qty: grouped[k].qty,

      amount: grouped[k].amount,

      records: grouped[k].records

    });

  });

  list.sort(function (a, b) {

    return b.amount - a.amount;

  });

  return list.slice(0, limit);

}

/*****************************************************
 * Category -> Item Breakdown
 *****************************************************/

function groupExpenseByCategoryItem(rows) {

  const result = {};

  rows.forEach(function (r) {

    const category =
      lookupNameCached(
        "CategoryMaster",
        "CategoryID",
        r.CategoryID,
        "CategoryName"
      );

    const item =
      lookupNameCached(
        "ItemMaster",
        "ItemID",
        r.ItemID,
        "ItemName"
      );

    if (!result[category]) {
      result[category] = {};
    }

    if (!result[category][item]) {

      result[category][item] = {

        qty: 0,

        amount: 0,

        records: 0,

        unit: r.Unit

      };

    }

    result[category][item].qty +=
      toNumber(r.Qty);

    result[category][item].amount +=
      toNumber(r.Amount);

    result[category][item].records++;

  });

  return result;

}

/*****************************************************
 * Expense Analytics
 *****************************************************/
function expenseAnalytics(rows) {

  const result = {};

  rows.forEach(function (r) {

    const category = lookupNameCached(
      "CategoryMaster",
      "CategoryID",
      r.CategoryID,
      "CategoryName"
    );

    const item = lookupNameCached(
      "ItemMaster",
      "ItemID",
      r.ItemID,
      "ItemName"
    );

    if (!result[item]) {

      result[item] = {

        category: category,

        qty: 0,

        amount: 0,

        averageRate: 0,

        purchaseDays: {},

        vendors: {},

        records: 0,

        unit: r.Unit

      };

    }

    result[item].qty += toNumber(r.Qty);
    result[item].amount += toNumber(r.Amount);
    result[item].records++;

    if (r.Date) {
      result[item].purchaseDays[
        formatDate(r.Date)
      ] = true;
    }

    if (r.VendorName) {
      result[item].vendors[
        r.VendorName
      ] = true;
    }

  });

  Object.keys(result).forEach(function (item) {

    const x = result[item];

    x.averageRate =
      x.qty > 0
        ? Number((x.amount / x.qty).toFixed(2))
        : 0;

    x.purchaseDays =
      Object.keys(x.purchaseDays);

    x.vendors =
      Object.keys(x.vendors);

  });

  return result;

}

/*****************************************************
 * Expense Comparison
 * Compare Current Period vs Previous Period
 *****************************************************/

function expenseComparison(currentRows, previousRows) {

  //--------------------------------------------------
  // Analytics for both periods
  //--------------------------------------------------

  const current =
    expenseAnalytics(currentRows);

  const previous =
    expenseAnalytics(previousRows);

  //--------------------------------------------------
  // Merge all item names
  //--------------------------------------------------

  const items = {};

  Object.keys(current).forEach(function (k) {
    items[k] = true;
  });

  Object.keys(previous).forEach(function (k) {
    items[k] = true;
  });

  //--------------------------------------------------
  // Build comparison
  //--------------------------------------------------

  const comparison = {};

  Object.keys(items).forEach(function (item) {

    const c = current[item] || {};

    const p = previous[item] || {};

    const currentQty =
      toNumber(c.qty);

    const previousQty =
      toNumber(p.qty);

    const currentAmount =
      toNumber(c.amount);

    const previousAmount =
      toNumber(p.amount);

    const currentRate =
      toNumber(c.averageRate);

    const previousRate =
      toNumber(p.averageRate);

    comparison[item] = {

      category:
        c.category ||
        p.category ||
        "",

      unit:
        c.unit ||
        p.unit ||
        "",

      //----------------------------------

      currentQty:
        currentQty,

      previousQty:
        previousQty,

      qtyDifference:
        currentQty -
        previousQty,

      qtyDifferencePercent:

        previousQty == 0

          ? 0

          : Number(

            (

              (

                currentQty -

                previousQty

              )

              /

              previousQty

              *

              100

            ).toFixed(2)

          ),

      //----------------------------------

      currentAmount:
        currentAmount,

      previousAmount:
        previousAmount,

      amountDifference:
        currentAmount -
        previousAmount,

      amountDifferencePercent:

        previousAmount == 0

          ? 0

          : Number(

            (

              (

                currentAmount -

                previousAmount

              )

              /

              previousAmount

              *

              100

            ).toFixed(2)

          ),

      //----------------------------------

      currentRate:
        currentRate,

      previousRate:
        previousRate,

      rateDifference:
        Number(

          (

            currentRate -

            previousRate

          ).toFixed(2)

        ),

      rateIncreasePercent:

        previousRate == 0

          ? 0

          : Number(

            (

              (

                currentRate -

                previousRate

              )

              /

              previousRate

              *

              100

            ).toFixed(2)

          )

    };

  });

  //--------------------------------------------------

  return comparison;

}

function expenseTransactions(rows) {

  return rows.map(function (r) {

    return {

      expenseItemID: r.ExpenseItemID,

      entryID: r.EntryID,

      date: formatDate(r.Date),

      category:
        lookupNameCached(
          "CategoryMaster",
          "CategoryID",
          r.CategoryID,
          "CategoryName"
        ),

      item:
        lookupNameCached(
          "ItemMaster",
          "ItemID",
          r.ItemID,
          "ItemName"
        ),

      qty: toNumber(r.Qty),

      unit: r.Unit,

      unitPrice: toNumber(r.UnitPrice),

      amount: toNumber(r.Amount),

      vendor: r.VendorName,

      paymentMode: r.PaymentMode,

      notes: r.Notes

    };

  });

}
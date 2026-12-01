/*****************************************************
 * AGS ERP Analytics API v2
 * GroceryVendorLedger.gs
 *****************************************************/

function getVendorLedger(params) {

  params = params || {};

  let rows = getObjects("GroceryVendorLedger");

  //------------------------------------------------
  // Date
  //------------------------------------------------

  rows = filterDateRange(
    rows,
    "Date",
    params.from,
    params.to
  );

  //------------------------------------------------
  // Month
  //------------------------------------------------

  if (params.month) {

    rows = rows.filter(r =>

      r.MonthYearText == params.month

    );

  }

  //------------------------------------------------
  // Single Date
  //------------------------------------------------

  if (params.date) {

    rows = rows.filter(r =>

      formatDate(r.Date) == params.date

    );

  }

  return {

    summary:
      vendorSummary(rows),

    paymentSplit:
      paymentSplit(rows),

    dailyTrend:
      vendorDaily(rows),

    monthlyTrend:
      vendorMonthly(rows),

    outstanding:
      outstanding(rows),

    transactions:
      vendorTransactions(rows)

  };

}


/*****************************************************
 * Summary
 *****************************************************/

function vendorSummary(rows) {

  let bill = 0;

  let cash = 0;

  let upi = 0;

  let balance = 0;

  rows.forEach(r => {

    bill += toNumber(r.Bill);

    cash += toNumber(r.Cash);

    upi += toNumber(r.UPI);

    balance += toNumber(r.Balance);

  });

  return {

    totalBill: bill,

    totalCash: cash,

    totalUPI: upi,

    pendingBalance: balance,

    totalRecords: rows.length

  };

}


/*****************************************************
 * Payment Split
 *****************************************************/

/*****************************************************
 * Payment Split
 *****************************************************/
function paymentSplit(rows) {

  let bill = 0;
  let cash = 0;
  let upi = 0;
  let balance = 0;

  rows.forEach(r => {

    bill += toNumber(r.Bill);
    cash += toNumber(r.Cash);
    upi += toNumber(r.UPI);
    balance += toNumber(r.Balance);

  });

  const totalPaid = cash + upi;

  return {

    bill: {

      amount: bill

    },

    cash: {

      amount: cash,

      percent:
        totalPaid == 0
          ? 0
          : Number(((cash / totalPaid) * 100).toFixed(2))

    },

    upi: {

      amount: upi,

      percent:
        totalPaid == 0
          ? 0
          : Number(((upi / totalPaid) * 100).toFixed(2))

    },

    balance: {

      amount: balance,

      percent:
        bill == 0
          ? 0
          : Number(((balance / bill) * 100).toFixed(2))

    }

  };

}


/*****************************************************
 * Daily Trend
 *****************************************************/

function vendorDaily(rows) {

  return groupVendor(rows, "Date");

}


/*****************************************************
 * Monthly Trend
 *****************************************************/

function vendorMonthly(rows) {

  return groupVendor(rows, "MonthYearText");

}


/*****************************************************
 * Outstanding Bills
 *****************************************************/

function outstanding(rows) {

  let list = [];

  rows.forEach(r => {

    if (toNumber(r.Balance) > 0) {

      list.push({

        date: formatDate(r.Date),

        balance: toNumber(r.Balance),

        bill: toNumber(r.Bill),

        cash: toNumber(r.Cash),

        upi: toNumber(r.UPI),

        notes: r.Notes

      });

    }

  });

  list.sort(function (a, b) {

    return b.balance - a.balance;

  });

  return list;

}

/*****************************************************
 * Vendor Transactions
 * Returns individual grocery vendor ledger records
 *****************************************************/

function vendorTransactions(rows) {

  let list = [];

  rows.forEach(r => {

    list.push({

      date:
        formatDate(r.Date),

      month:
        r.MonthYearText || "",

      bill:
        toNumber(r.Bill),

      cash:
        toNumber(r.Cash),

      upi:
        toNumber(r.UPI),

      balance:
        toNumber(r.Balance),

      notes:
        r.Notes || ""

    });

  });

  // Sort oldest → newest

  list.sort(function (a, b) {

    return a.date.localeCompare(b.date);

  });

  return list;

}


/*****************************************************
 * Generic Group
 *****************************************************/

function groupVendor(rows, key) {

  let result = {};

  rows.forEach(r => {

    let value = r[key];

    if (key == "Date") {

      value = formatDate(value);

    }

    if (!result[value]) {

      result[value] = {

        bill: 0,

        cash: 0,

        upi: 0,

        balance: 0,

        records: 0

      };

    }

    result[value].bill += toNumber(r.Bill);

    result[value].cash += toNumber(r.Cash);

    result[value].upi += toNumber(r.UPI);

    result[value].balance += toNumber(r.Balance);

    result[value].records++;

  });

  return result;

}

function debugGroceryVendorLedger() {

  const rows = getObjects("GroceryVendorLedger");

  Logger.log(JSON.stringify(rows.slice(0, 5), null, 2));

  return {
    rowCount: rows.length,
    columns: rows.length
      ? Object.keys(rows[0])
      : [],
    firstRows: rows.slice(0, 5)
  };
}
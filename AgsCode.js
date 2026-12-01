function doGet(e) {

  var params = (e && e.parameter) ? e.parameter : {};

  // var token = params.token;
  // var expectedToken = "1pHnE7aYDbL1gpN9IjpbIDVASeagUyQHGBkmR-XHof9A_secure_access";

  // if (token !== expectedToken) {
  //   return json({ error: "Unauthorized" });
  // }

  var action = params.action;

  if (action) {
    return handleAnalytics(action, params);
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var table = params.table;
  var type = params.type || "raw";
  var from = params.from;
  var to = params.to;

  if (!table) {
    return json({ error: "table is required" });
  }

  var sheet = ss.getSheetByName(table);
  if (!sheet) return json({ error: "Invalid table" });

  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var rows = data.slice(1);

  // ROUTER
  switch (table) {

    case "DailyEntry":
      return json(handleDailyEntry(rows, from, to));

    case "DailyProd":
      return json(handleDailyProd(rows, from, to));

    case "ExpenseLineItems":
      return json(handleExpense(rows, from, to));

    case "GroceryVendorLedger":
      return json(handleGrocery(rows, from, to));

    case "Attendance":
      return json(handleAttendance(rows, from, to));

    case "SalaryPayments":
      return json(handleSalaryPayments(rows));

    default:
      return json({ data: rows.slice(0, 200) });
  }
}

function handleDailyEntry(rows, from, to) {

  return rows
    .filter(r => {

      var d = format(r[1]);

      if (from && to) {
        return d >= from && d <= to;
      }

      return true;
    })

    .map(r => ({

      EntryID: r[0],

      Date: format(r[1]),

      SalesEarlyMorning: r[2],

      SalesMorning: r[3],

      SalesEvening: r[4],

       Expenses:
        (r[5] || 0) +
        (r[6] || 0) +
        (r[7] || 0) +
        (r[8] || 0) +
        (r[9] || 0) +
        (r[10] || 0) +
        (r[11] || 0),

      Total:
        (r[2] || 0) +
        (r[3] || 0) +
        (r[4] || 0)

    }))

    .slice(-30); // safety limit
}

function handleDailyProd(rows, from, to) {

  var result = {};

  rows.forEach(r => {

    var date = format(r[1]);          // Date
    var item = r[2];                  // Item
    var qty = Number(r[3]) || 0;      // Qty
    var unit = r[4];                  // Unit

    var wasteQty = Number(r[6]) || 0; // WasteQty
    var wasteUnit = r[7];             // WasteUnit

    var outputQty = Number(r[8]) || 0; // CalOutputQty
    var outputUnit = r[9];             // CalOutputUnit

    if (from && to) {
      if (date < from || date > to) return;
    }

    if (!result[item]) {
      result[item] = {
        producedQty: 0,
        producedUnit: unit,
        wasteQty: 0,
        wasteUnit: wasteUnit,
        netOutputQty: 0,
        netOutputUnit: outputUnit
      };
    }

    result[item].producedQty += qty;
    result[item].wasteQty += wasteQty;
    result[item].netOutputQty += outputQty;
  });

  return result;
}

function handleExpenseTest(rows, from, to) {

  var debug = [];

  rows.forEach(r => {

    debug.push({
      rawDate: r[2],
      formatted: normalizeDate(r[2]),
      from: from,
      to: to
    });
  });

  return debug.slice(0, 10);
}

function handleExpense(rows, from, to) {

  var result = {};
  var skipped = 0;

  rows.forEach(r => {

    var expenseItemID = r[0];
    var entryID = r[1];

    // SAFE DATE HANDLING
    var rawDate = r[2];
    var date = rawDate ? format(rawDate) : null;

    var categoryID = r[3];
    var itemID = r[4];

    var qty = Number(r[5]) || 0;
    var unit = r[6];
    var unitPrice = Number(r[7]) || 0;
    var amount = Number(r[8]) || 0;

    var vendor = r[9];
    var paymentMode = r[10];

    // --------------------------
    // DEBUG SAFE GUARD (DO NOT DROP ROWS SILENTLY)
    // --------------------------
    if (!itemID || !categoryID) {
      skipped++;
      return;
    }

    // --------------------------
    // DATE FILTER (SAFE)
    // --------------------------
    if (from && to && date) {
      if (!(date >= from && date <= to)) return;
    }

    // --------------------------
    // DO NOT BLOCK EVERYTHING
    // --------------------------
    if (qty < 0) qty = 0;

    // --------------------------
    // AGGREGATION
    // --------------------------
    var key = categoryID + " → " + itemID;

    if (!result[key]) {
      result[key] = {
        qty: 0,
        amount: 0,
        vendors: {},
        paymentModes: {}
      };
    }

    result[key].qty += qty;
    result[key].amount += amount;

    if (vendor) {
      result[key].vendors[vendor] =
        (result[key].vendors[vendor] || 0) + amount;
    }

    if (paymentMode) {
      result[key].paymentModes[paymentMode] =
        (result[key].paymentModes[paymentMode] || 0) + amount;
    }
  });

  // IMPORTANT DEBUG OUTPUT
  return {
    data: result,
    debug: {
      skippedRows: skipped,
      totalRows: rows.length
    }
  };
}
function handleGrocery(rows, from, to) {

  return rows
    .filter(r => {
      var date = format(r[2]);

      if (from && to) {
        return date >= from && date <= to;
      }
      return true;
    })
    .map(r => ({
      EntryID: r[0],
      Month: r[1],
      Date: format(r[2]),
      Bill: r[3],
      Cash: r[4],
      UPI: r[5],
      Balance: r[6]
    }));
}

function handleSalaryPayments(rows) {

  var result = {};

  rows.forEach(r => {

    var employeeId = r[1];        // EmployeeID
    var baseSalary = Number(r[2]) || 0;
    var specialPay = Number(r[3]) || 0;
    var paymentMode = r[4];
    var advance = Number(r[5]) || 0;
    var paidOn = format(r[6]);
    var balance = Number(r[7]) || 0;

    if (!result[employeeId]) {
      result[employeeId] = {
        totalBaseSalary: 0,
        totalSpecialPay: 0,
        totalAdvance: 0,
        totalPaid: 0,
        totalBalance: 0,
        records: []
      };
    }

    result[employeeId].totalBaseSalary += baseSalary;
    result[employeeId].totalSpecialPay += specialPay;
    result[employeeId].totalAdvance += advance;
    result[employeeId].totalBalance += balance;

    result[employeeId].records.push({
      paidOn,
      baseSalary,
      specialPay,
      advance,
      paymentMode,
      balance
    });
  });

  return result;
}

function handleAttendance(rows, from, to) {

  var result = [];

  rows.forEach(r => {

    var date = format(r[1]);
    var employeeId = r[2];
    var shiftId = r[3];
    var status = r[4];

    if (from && to) {
      if (date < from || date > to) return;
    }

    result.push({
      date: date,
      employeeId: employeeId,
      shiftId: shiftId,
      status: status
    });
  });

  return result;
}

function format(d) {
  return Utilities.formatDate(new Date(d), "Asia/Kolkata", "yyyy-MM-dd");
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function createDailyEntry() {

  const SHEET_NAME = "DailyEntry";

  const ss = SpreadsheetApp.openById(
    "1pHnE7aYDbLlgpN9IjpbIDVASeagUyQHGbkmR-XHof9A"
  );

  const sheet = ss.getSheetByName(SHEET_NAME);

  const today = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "yyyyMMdd"
  );

  const dateValue = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "yyyy-MM-dd"
  );

  const data = sheet.getDataRange().getValues();

  // Prevent duplicate row
  const exists = data.some(r =>
    String(r[0]) === today
  );

  if (exists) {
    Logger.log("DailyEntry already exists");
    return;
  }

  sheet.appendRow([
    today,        // 1 EntryID
    dateValue,      // 2 Date
    0,              // 3 SalesEarlyMorning
    0,              // 4 SalesMorning
    0,              // 5 SalesEvening
    0,              // 6 ExpensesMorning
    0,              // 7 ExpensesEvening
    0,              // 8 ExpensesGroceries
    0,              // 9 ExpensesPackaging
    0,              // 10 ExpensesVegetables
    0,              // 11 ExpensesGasCylinder
    0,              // 12 ExpenseOthers
    "",             // 13 ExpenseOthersDescrp
    0,              // 14 ProcurementTotal
    "",             // 15 Notes
    new Date(),     // 16 SubmittedAt
    "System"        // 17 SubmittedBy
  ]);

  Logger.log("DailyEntry created");
}

function createGroceryLedgerEntry() {

  const SHEET_NAME = "GroceryVendorLedger";

  const ss = SpreadsheetApp.openById(
    "1pHnE7aYDbLlgpN9IjpbIDVASeagUyQHGbkmR-XHof9A"
  );

  const sheet = ss.getSheetByName(SHEET_NAME);

  const todayId = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "yyyyMMdd"
  );

  const dateValue = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "yyyy-MM-dd"
  );

  const monthValue = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "MMM yyyy"
  );

  const newMonthValue = Utilities.formatDate(
    new Date(),
    "Asia/Kolkata",
    "MMM yyyy"
  );
  const entryId = "GROC" + todayId;

  const data = sheet.getDataRange().getValues();

  // Prevent duplicate row
  const exists = data.some(r =>
    String(r[0]) === entryId
  );

  if (exists) {
    Logger.log("GroceryLedger already exists");
    return;
  }

  sheet.appendRow([
    entryId,          // EntryID
    monthValue,        // monthly
    dateValue,        // Date
    0,                // Bill
    0,                // Cash
    0,                // UPI
    0,                // Balance
    "Auto generated"  // Notes
  ]);

  Logger.log("GroceryLedger row created");
}

function createDailyRecords() {

  createDailyEntry();
  createGroceryLedgerEntry();

}

function doPost(e) {

  var data = JSON.parse(e.postData.contents);

  var order = {
    orderId: data.orderId,
    date: Utilities.formatDate(new Date(), "Asia/Kolkata", "dd-MM-yyyy"),
    time: Utilities.formatDate(new Date(), "Asia/Kolkata", "HH:mm"),
    paymentMode: data.paymentMode,
    total: data.total,
    items: data.items
  };

  var billText = generateBill(order);

  return ContentService
    .createTextOutput(JSON.stringify({
      status: "success",
      bill: billText
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function generateBill(order) {

  var header = `
========================
      AGS HOTEL
========================
`;

  var body = `
Order ID : ${order.orderId}
Date     : ${order.date}
Time     : ${order.time}
------------------------
ITEM        QTY   AMT
------------------------
`;

  var itemsText = "";

  order.items.forEach(i => {
    itemsText +=
      padRight(i.name, 12) +
      padLeft(i.qty, 3) +
      padLeft(i.amount, 7) +
      "\n";
  });

  var footer = `
------------------------
TOTAL: ₹${order.total}
PAYMENT: ${order.paymentMode}
------------------------
Thank You!
Visit Again
`;

  return header + body + itemsText + footer;
}

function padRight(text, length) {
  text = String(text);
  return text + " ".repeat(Math.max(0, length - text.length));
}

function padLeft(text, length) {
  text = String(text);
  return " ".repeat(Math.max(0, length - text.length)) + text;
}
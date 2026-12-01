/*****************************************************
 * AGS ERP Analytics API v2
 * Production.gs
 *****************************************************/

function getProduction(params) {

  params = params || {};

  let rows = getObjects("DailyProd");

  //--------------------------------------------------
  // Date Range
  //--------------------------------------------------

  rows = filterDateRange(
    rows,
    "Date",
    params.from,
    params.to
  );

  //--------------------------------------------------
  // Month
  //--------------------------------------------------

  rows = filterMonth(
    rows,
    "Date",
    params.month
  );

  //--------------------------------------------------
  // Single Date
  //--------------------------------------------------

  if (params.date) {

    rows = rows.filter(r =>
      formatDate(r.Date) == params.date
    );

  }

  //--------------------------------------------------
  // Item
  //--------------------------------------------------

  if (params.item) {

    rows = rows.filter(r =>
      r.Item == params.item
    );

  }

  //--------------------------------------------------
  // Shift
  //--------------------------------------------------

  if (params.shift) {

    rows = rows.filter(r =>
      r.ShiftID == params.shift
    );

  }

  return {

    summary:
      productionSummary(rows),

    menuProduction:
      groupProduction(
        rows,
        "Item",
        "MenuItems",
        "MenuItemID",
        "ItemName"
      ),

    productionByShift:
      groupProduction(rows, "ShiftID"),

    dailyTrend:
      groupProduction(rows, "Date"),

    topProduced:
      topProduction(rows, 10),

    highestWaste:
      topWaste(rows, 10),

    menuAnalytics:
    productionAnalytics(rows)

  };

}


/*****************************************************
 * Production Summary
 *****************************************************/

function productionSummary(rows) {

  let inputQty = 0;
  let outputQty = 0;
  let wasteQty = 0;

  rows.forEach(r => {

    inputQty += toNumber(r.Qty);

    outputQty += toNumber(r.CalOutputQty);

    wasteQty += toNumber(r.WasteQty);

  });

  const efficiency =
    outputQty == 0
      ? 0
      : Number(
          (
            ((outputQty - wasteQty) / outputQty) * 100
          ).toFixed(2)
        );

  return {

    totalInputQty: inputQty,

    totalOutputQty: outputQty,

    totalWasteQty: wasteQty,

    efficiency: efficiency,

    totalRecords: rows.length

  };

}


/*****************************************************
 * Group Production
 *****************************************************/

function groupProduction(
  rows,
  key,
  lookupTable,
  lookupKey,
  lookupValue
) {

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

        inputQty: 0,

        outputQty: 0,

        wasteQty: 0,

        records: 0

      };

    }

    result[value].inputQty += toNumber(r.Qty);

    result[value].outputQty += toNumber(r.CalOutputQty);

    result[value].wasteQty += toNumber(r.WasteQty);

    result[value].records++;

  });

  return result;

}


/*****************************************************
 * Top Produced Items
 *****************************************************/

function topProduction(rows, limit) {

  let grouped = {};

  rows.forEach(r => {

    const item = lookupNameCached(
      "MenuItems",
      "MenuItemID",
      r.Item,
      "ItemName"
    );

    if (!grouped[item]) {

      grouped[item] = {

        qty: 0,

        unit: r.CalOutputUnit

      };

    }

    grouped[item].qty +=
      toNumber(r.CalOutputQty);

  });

  let list = [];

  Object.keys(grouped).forEach(k => {

    list.push({

      item: k,

      qty: grouped[k].qty,

      unit: grouped[k].unit

    });

  });

  list.sort(function (a, b) {

    return b.qty - a.qty;

  });

  return list.slice(0, limit);

}


/*****************************************************
 * Highest Wastage
 *****************************************************/

function topWaste(rows, limit) {

  let grouped = {};

  rows.forEach(r => {

    const item = lookupNameCached(
      "MenuItems",
      "MenuItemID",
      r.Item,
      "ItemName"
    );

    if (!grouped[item]) {

      grouped[item] = {

        qty: 0,

        unit: r.WasteUnit

      };

    }

    grouped[item].qty +=
      toNumber(r.WasteQty);

  });

  let list = [];

  Object.keys(grouped).forEach(k => {

    list.push({

      item: k,

      wasteQty: grouped[k].qty,

      unit: grouped[k].unit

    });

  });

  list.sort(function (a, b) {

    return b.wasteQty - a.wasteQty;

  });

  return list.slice(0, limit);

}

function productionAnalytics(rows){

    const result={};

    rows.forEach(function(r){

        const item=lookupNameCached(
            "MenuItems",
            "MenuItemID",
            r.Item,
            "ItemName"
        );

        if(!result[item]){

            result[item]={

                produced:0,

                waste:0,

                estimatedSold:0,

                unit:r.CalOutputUnit,

                records:0

            };

        }

        result[item].produced +=
            toNumber(r.CalOutputQty);

        result[item].waste +=
            toNumber(r.WasteQty);

        result[item].estimatedSold +=
            (
                toNumber(r.CalOutputQty)
                -
                toNumber(r.WasteQty)
            );

        result[item].records++;

    });

    return result;

}
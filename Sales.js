/*****************************************************
 * AGS ERP Analytics API v2
 * Sales.gs
 *****************************************************/

function getSales(params) {

  params = params || {};

  let rows = getObjects("DailyEntry");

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

  return {

    summary:
      salesSummary(rows),

    dailyTrend:
      salesTrend(rows),

    highestSalesDays:
      topSales(rows, 10),

    lowestSalesDays:
      lowestSales(rows, 10)

  };

}


/*****************************************************
 * Summary
 *****************************************************/

function salesSummary(rows) {

  let earlyMorning = 0;
  let morning = 0;
  let evening = 0;

  rows.forEach(r => {

    earlyMorning += toNumber(r.SalesEarlyMorning);

    morning += toNumber(r.SalesMorning);

    evening += toNumber(r.SalesEvening);

  });

  const total = earlyMorning + morning + evening;

  return {

    totalSales: total,

    earlyMorningSales: earlyMorning,

    morningSales: morning,

    eveningSales: evening,

    averageDailySales:

      rows.length == 0
        ? 0
        : Number((total / rows.length).toFixed(2)),

    totalDays: rows.length

  };

}


/*****************************************************
 * Daily Trend
 *****************************************************/

function salesTrend(rows){

    let result={};

    rows.forEach(r=>{

        const date=formatDate(r.Date);

        const earlyMorning =
            toNumber(r.SalesEarlyMorning);

        const morning =
            toNumber(r.SalesMorning);

        const evening =
            toNumber(r.SalesEvening);

        result[date]={

            earlyMorning: earlyMorning,

            morning: morning,

            evening: evening,

            total:
                earlyMorning +
                morning +
                evening

        };

    });

    return result;
}


/*****************************************************
 * Top Sales Days
 *****************************************************/

function topSales(rows,limit){

    let list=[];

    rows.forEach(r=>{

        const earlyMorning =
            toNumber(r.SalesEarlyMorning);

        const morning =
            toNumber(r.SalesMorning);

        const evening =
            toNumber(r.SalesEvening);

        list.push({

            date:formatDate(r.Date),

            earlyMorning: earlyMorning,

            morning: morning,

            evening: evening,

            total:
                earlyMorning +
                morning +
                evening

        });

    });

    list.sort(function(a,b){

        return b.total-a.total;

    });

    return list.slice(0,limit);
}


/*****************************************************
 * Lowest Sales Days
 *****************************************************/

function lowestSales(rows,limit){

    let list=[];

    rows.forEach(r=>{

        const earlyMorning =
            toNumber(r.SalesEarlyMorning);

        const morning =
            toNumber(r.SalesMorning);

        const evening =
            toNumber(r.SalesEvening);

        list.push({

            date:formatDate(r.Date),

            earlyMorning: earlyMorning,

            morning: morning,

            evening: evening,

            total:
                earlyMorning +
                morning +
                evening

        });

    });

    list.sort(function(a,b){

        return a.total-b.total;

    });

    return list.slice(0,limit);
}
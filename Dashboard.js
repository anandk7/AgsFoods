/*****************************************************
 * AGS ERP Analytics API v2
 * Dashboard.gs
 *****************************************************/

function getDashboard(params){

    params = params || {};

  const todayDate = params.date
    ? params.date
    : formatDate(new Date());

  const month = params.month
    ? params.month
    : formatMonth(new Date());

    //--------------------------------------------------
    // Today
    //--------------------------------------------------

    const todaySales =
        getSales({date:todayDate});

    const todayExpense =
        getExpenses({date:todayDate});

    const todayProduction =
        getProduction({date:todayDate});

    //--------------------------------------------------
    // Current Month
    //--------------------------------------------------

    const monthSales =
        getSales({month:month});

    const monthExpense =
        getExpenses({month:month});

    const monthProduction =
        getProduction({month:month});

    const vendor =
        getVendorLedger({month:month});

    //--------------------------------------------------
    // Profit
    //--------------------------------------------------

    const todayProfit =
        todaySales.summary.totalSales -
        todayExpense.summary.totalExpense;

    const monthProfit =
        monthSales.summary.totalSales -
        monthExpense.summary.totalExpense;

    //--------------------------------------------------

    return{

        today:{

            sales:todaySales.summary,

            expenses:todayExpense.summary,

            production:todayProduction.summary,

            profit:todayProfit

        },

        month:{

            sales:monthSales.summary,

            expenses:monthExpense.summary,

            production:monthProduction.summary,

            profit:monthProfit

        },

        groceryVendor:{

            summary:vendor.summary,

            paymentSplit:vendor.paymentSplit

        }

    };

}

function formatMonth(date){
    return Utilities.formatDate(
        new Date(date),
        Session.getScriptTimeZone(),
        "yyyy-MM"
    );
}
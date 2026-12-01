/*****************************************************
 * AGS ERP Analytics API v2
 * Analytics.gs
 *****************************************************/

function handleAnalytics(action, params) {

  if (!action) {
    return failure("Action parameter is required.");
  }
  try {

    // --------------------------
    // Common Parameters
    // --------------------------

    params = params || {};

    params.date = params.date || "";
    params.from = params.from || "";
    params.to = params.to || "";
    if (params.month) {
      params.month = String(params.month).trim();
    }
    params.item = params.item || "";
    params.category = params.category || "";
    params.vendor = params.vendor || "";
    params.employee = params.employee || "";
    params.shift = params.shift || "";

    switch ((action || "").toLowerCase()) {

      case "dashboard":
        return success(getDashboard(params));

      case "sales":
        return success(getSales(params));

      case "menusales":
        return success(getMenuSales(params));

      case "expenses":
        return success(getExpenses(params));

      case "production":
        return success(getProduction(params));

      case "vendors":
        return success(getVendorLedger(params));

      case "employees":
        return success(getEmployees(params));

      case "attendance":
        return success(getAttendance(params));

      case "reports":
        return success(getReports(params));

      case "health":
        return success(getHealth());

      default:

        return failure(
          "Unknown action : " + action
        );

    }

  } catch (err) {

    return failure(err.toString());

  }

}
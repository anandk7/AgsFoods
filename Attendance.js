/*****************************************************
 * AGS ERP Analytics API v2
 * Attendance.gs
 *****************************************************/

function getAttendance(params){

    params = params || {};

    let rows = getObjects("Attendance");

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

    if(params.date){

        rows = rows.filter(r=>
            formatDate(r.Date)==params.date
        );

    }

    //--------------------------------------------------
    // Employee
    //--------------------------------------------------

    if(params.employee){

        rows = rows.filter(r=>
            r.EmployeeID==params.employee
        );

    }

    //--------------------------------------------------
    // Shift
    //--------------------------------------------------

    if(params.shift){

        rows = rows.filter(r=>
            r.ShiftID==params.shift
        );

    }

    //--------------------------------------------------
    // Status
    //--------------------------------------------------

    if(params.status){

        rows = rows.filter(r=>
            r.Status==params.status
        );

    }

    return{

        summary:
            attendanceSummary(rows),

        employeeWise:
            attendanceByEmployee(rows),

        shiftWise:
            attendanceByShift(rows),

        dailyTrend:
            attendanceByDate(rows)

    };

}


/*****************************************************
 * Summary
 *****************************************************/

function attendanceSummary(rows){

    let present=0;
    let absent=0;
    let leave=0;

    rows.forEach(r=>{

        switch(String(r.Status).toLowerCase()){

            case "present":
                present++;
                break;

            case "absent":
                absent++;
                break;

            case "leave":
                leave++;
                break;

        }

    });

    return{

        totalRecords:rows.length,

        present:present,

        absent:absent,

        leave:leave,

        attendancePercent:
            rows.length==0
            ?0
            :Number(((present/rows.length)*100).toFixed(2))

    };

}


/*****************************************************
 * Employee Wise
 *****************************************************/

function attendanceByEmployee(rows){

    let result={};

    rows.forEach(r=>{

      const name = lookupNameCached(
        "Employees",
        "EmployeeID",
        r.EmployeeID,
        "Name"
      );

        if(!result[name]){

            result[name]={

                present:0,

                absent:0,

                leave:0,

                records:0

            };

        }

        switch(String(r.Status).toLowerCase()){

            case "present":
                result[name].present++;
                break;

            case "absent":
                result[name].absent++;
                break;

            case "leave":
                result[name].leave++;
                break;

        }

        result[name].records++;

    });

    return result;

}


/*****************************************************
 * Shift Wise
 *****************************************************/

function attendanceByShift(rows){

    let result={};

    rows.forEach(r=>{

        const shift = r.ShiftID;

        if(!result[shift]){

            result[shift]=0;

        }

        result[shift]++;

    });

    return result;

}


/*****************************************************
 * Daily Trend
 *****************************************************/

function attendanceByDate(rows){

    let result={};

    rows.forEach(r=>{

        const d = formatDate(r.Date);

        if(!result[d]){

            result[d]=0;

        }

        result[d]++;

    });

    return result;

}

function syncAttendanceCalendar() {

  const ss = SpreadsheetApp.openById(
    "1pHnE7aYDbLlgpN9IjpbIDVASeagUyQHGbkmR-XHof9A"
  );

  const employeeSheet = ss.getSheetByName("Employees");
  const calendarSheet = ss.getSheetByName("AttendanceCalendar");

  if (!employeeSheet) {
    throw new Error("Employees sheet not found");
  }

  if (!calendarSheet) {
    throw new Error("AttendanceCalendar sheet not found");
  }

  // --------------------------------------------------
  // Read Employees
  // --------------------------------------------------

  const employeeData = employeeSheet.getDataRange().getValues();

  const employeeHeaders = employeeData[0];

  const employeeIDIndex =
    employeeHeaders.indexOf("EmployeeID");

  const isActiveIndex =
    employeeHeaders.indexOf("IsActive");

  const joiningDateIndex =
    employeeHeaders.indexOf("joiningDate");

  const resignedDateIndex =
    employeeHeaders.indexOf("resignedDate");

  if (employeeIDIndex === -1) {
    throw new Error("EmployeeID column not found");
  }

  // --------------------------------------------------
  // Read existing AttendanceCalendar
  // --------------------------------------------------

  const calendarData =
    calendarSheet.getDataRange().getValues();

  const calendarHeaders = calendarData[0];

  const calendarIDIndex =
    calendarHeaders.indexOf("CalendarID");

  const dateIndex =
    calendarHeaders.indexOf("Date");

  const calendarEmployeeIndex =
    calendarHeaders.indexOf("EmployeeID");

  if (
    calendarIDIndex === -1 ||
    dateIndex === -1 ||
    calendarEmployeeIndex === -1
  ) {
    throw new Error(
      "AttendanceCalendar must have CalendarID, Date and EmployeeID"
    );
  }

  // --------------------------------------------------
  // Build existing keys
  // --------------------------------------------------

  const existing = new Set();

  for (let i = 1; i < calendarData.length; i++) {

    const employeeID =
      String(calendarData[i][calendarEmployeeIndex]);

    const date =
      calendarData[i][dateIndex];

    if (!employeeID || !date) continue;

    const dateKey =
      Utilities.formatDate(
        new Date(date),
        "Asia/Kolkata",
        "yyyyMMdd"
      );

    existing.add(
      employeeID + "-" + dateKey
    );
  }

  // --------------------------------------------------
  // Date range
  // --------------------------------------------------

  const today = new Date();

  const currentYear =
    today.getFullYear();

  // Start of current year
  const defaultStart =
    new Date(currentYear, 0, 1);

  // --------------------------------------------------
  // Generate missing rows
  // --------------------------------------------------

  const newRows = [];

  for (let i = 1; i < employeeData.length; i++) {

    const row = employeeData[i];

    const employeeID =
      String(row[employeeIDIndex]).trim();

    if (!employeeID) continue;

    const isActive =
      isActiveIndex === -1
        ? true
        : row[isActiveIndex];

    // Skip inactive employees only if they
    // don't have a historical resigned date.
    if (
      isActive !== true &&
      !row[resignedDateIndex]
    ) {
      continue;
    }

    // Joining date
    let startDate =
      row[joiningDateIndex]
        ? new Date(row[joiningDateIndex])
        : new Date(defaultStart);

    // Don't create dates before current year
    if (startDate < defaultStart) {
      startDate = new Date(defaultStart);
    }

    // Resigned date or today
    let endDate;

    if (row[resignedDateIndex]) {
      endDate = new Date(row[resignedDateIndex]);

      if (endDate > today) {
        endDate = new Date(today);
      }

    } else {

      endDate = new Date(today);

    }

    // ------------------------------------------------
    // Generate one row per employee per date
    // ------------------------------------------------

    for (
      let d = new Date(startDate);
      d <= endDate;
      d.setDate(d.getDate() + 1)
    ) {

      const dateKey =
        Utilities.formatDate(
          d,
          "Asia/Kolkata",
          "yyyyMMdd"
        );

      const calendarID =
        employeeID + "-" + dateKey;

      const key =
        employeeID + "-" + dateKey;

      if (existing.has(key)) {
        continue;
      }

      const dateValue =
        Utilities.formatDate(
          d,
          "Asia/Kolkata",
          "yyyy-MM-dd"
        );

      newRows.push([
        calendarID,
        dateValue,
        employeeID
      ]);

      existing.add(key);
    }
  }

  // --------------------------------------------------
  // Write rows
  // --------------------------------------------------

  if (newRows.length > 0) {

    calendarSheet
      .getRange(
        calendarSheet.getLastRow() + 1,
        1,
        newRows.length,
        3
      )
      .setValues(newRows);
  }

  Logger.log(
    "AttendanceCalendar synced. Added rows: " +
    newRows.length
  );
}
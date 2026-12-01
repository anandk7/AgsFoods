/*****************************************************
 * AGS ERP Analytics API v2
 * Employee.gs
 *****************************************************/

function getEmployees(params) {

  params = params || {};

  const employees = getObjects("Employees");
  let attendance = getObjects("Attendance");
  let payments = getObjects("SalaryPayments");

  //--------------------------------------------------
  // Attendance Date Filters
  //--------------------------------------------------

  attendance = filterDateRange(
    attendance,
    "Date",
    params.from,
    params.to
  );

  attendance = filterMonth(
    attendance,
    "Date",
    params.month
  );

  if (params.date) {

    attendance = attendance.filter(r =>
      formatDate(r.Date) == params.date
    );

  }

  //--------------------------------------------------
  // Payment Date Filters
  //--------------------------------------------------

  payments = filterDateRange(
    payments,
    "PaidOn",
    params.from,
    params.to
  );

  payments = filterMonth(
    payments,
    "PaidOn",
    params.month
  );

  //--------------------------------------------------
  // Employee Filter
  //--------------------------------------------------

  if (params.employee) {

    attendance = attendance.filter(r =>
      r.EmployeeID == params.employee
    );

    payments = payments.filter(r =>
      r.EmployeeID == params.employee
    );

  }

  return {

    summary:
      employeeSummary(employees, attendance, payments),

    employeeWise:
      employeeWiseSummary(
        employees,
        attendance,
        payments
      ),

    attendanceSummary:
      attendanceBreakdown(attendance),

    paymentSummary:
      paymentBreakdown(payments),

    paymentDetails:
      paymentDetails(payments),

    topSalaryPaid:
      topSalaryPaid(payments, 10)

  };

}

/*****************************************************
 * Summary
 *****************************************************/

function employeeSummary(
  employees,
  attendance,
  payments
) {

  let salary = 0;
  let advance = 0;
  let special = 0;
  let balance = 0;

  payments.forEach(r => {

    salary += toNumber(r.BaseSalary);

    special += toNumber(r.SpecialPay);

    advance += toNumber(r.Advance);

    balance += toNumber(r.BalancePayment);

  });

  return {

    totalEmployees: employees.length,

    activeEmployees:
      employees.filter(e => e.IsActive == true || e.IsActive == "TRUE").length,

    totalSalaryPaid: salary,

    totalSpecialPay: special,

    totalAdvance: advance,

    totalBalance: balance,

    attendanceRecords:
      attendance.length,

    paymentRecords:
      payments.length

  };

}

/*****************************************************
 * Employee Wise
 *****************************************************/

function employeeWiseSummary(
  employees,
  attendance,
  payments
) {

  let result = {};

  employees.forEach(emp => {

    const empAttendance = attendance.filter(a =>
      a.EmployeeID == emp.EmployeeID
    );

    const empPayments = payments.filter(p =>
      p.EmployeeID == emp.EmployeeID
    );

    const present =
      empAttendance.filter(a => a.Status == "Present").length;

    const leave =
      empAttendance.filter(a => a.Status == "Leave").length;

    const absent =
      empAttendance.filter(a => a.Status == "Absent").length;

    let paid = 0;
    let advance = 0;
    let special = 0;
    let balance = 0;

    empPayments.forEach(p => {

      paid += toNumber(p.BaseSalary);

      advance += toNumber(p.Advance);

      special += toNumber(p.SpecialPay);

      balance += toNumber(p.BalancePayment);

    });

    result[emp.Name] = {

      role: emp.Role,

      salaryType: emp.SalaryType,

      baseSalary:
        toNumber(emp.BaseSalary),

      presentDays: present,

      leaveDays: leave,

      absentDays: absent,

      salaryPaid: paid,

      specialPay: special,

      advance: advance,

      balance: balance

    };

  });

  return result;

}

/*****************************************************
 * Attendance Summary
 *****************************************************/

function attendanceBreakdown(rows) {

  let result = {};

  rows.forEach(r => {

    if (!result[r.Status]) {

      result[r.Status] = 0;

    }

    result[r.Status]++;

  });

  return result;

}

/*****************************************************
 * Payment Summary
 *****************************************************/

function paymentBreakdown(rows) {

  let result = {};

  rows.forEach(r => {

    const mode = r.PaymentMode || "Unknown";

    if (!result[mode]) {

      result[mode] = {

        amount: 0,

        count: 0

      };

    }

    result[mode].amount +=
      toNumber(r.BaseSalary) +
      toNumber(r.SpecialPay);

    result[mode].count++;

  });

  return result;

}

/*****************************************************
 * Payment Details
 * Returns transaction-level SalaryPayments records
 *****************************************************/

function paymentDetails(rows) {

  let list = [];

  rows.forEach(r => {

    const employeeName = lookupNameCached(
      "Employees",
      "EmployeeID",
      r.EmployeeID,
      "Name"
    );

    list.push({

      paymentId:
        r.PaymentsID,

      employeeId:
        r.EmployeeID,

      employee:
        employeeName,

      date:
        formatDate(r.PaidOn),

      advance:
        toNumber(r.Advance),

      paymentMode:
        r.PaymentMode || "",

      baseSalary:
        toNumber(r.BaseSalary),

      specialPay:
        toNumber(r.SpecialPay),

      balancePayment:
        toNumber(r.BalancePayment)

    });

  });

  // Sort chronologically
  list.sort(function (a, b) {

    return a.date.localeCompare(b.date);

  });

  return list;

}

/*****************************************************
 * Top Salary Paid
 *****************************************************/

function topSalaryPaid(rows, limit) {

  let grouped = {};

  rows.forEach(r => {

    const name = lookupNameCached(
      "Employees",
      "EmployeeID",
      r.EmployeeID,
      "Name"
    );

    if (!grouped[name]) {

      grouped[name] = 0;

    }

    grouped[name] +=
      toNumber(r.BaseSalary);

  });

  let list = [];

  Object.keys(grouped).forEach(k => {

    list.push({

      employee: k,

      salary: grouped[k]

    });

  });

  list.sort(function (a, b) {

    return b.salary - a.salary;

  });

  return list.slice(0, limit);

}
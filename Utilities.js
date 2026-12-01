/*****************************************************
 * AGS ERP Analytics API v2
 * Utilities.gs
 *****************************************************/

const TIMEZONE = "Asia/Kolkata";

/**
 * Return Spreadsheet
 */
function getSS() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Return Sheet
 */
function getSheet(sheetName) {

  const sheet = getSS().getSheetByName(sheetName);

  if (!sheet) {
    throw new Error("Sheet not found : " + sheetName);
  }

  return sheet;
}

/**
 * Return Headers
 */
function getHeaders(sheetName) {

  const sheet = getSheet(sheetName);

  return sheet
    .getRange(1,1,1,sheet.getLastColumn())
    .getValues()[0];

}

/**
 * Return All Rows
 */
function getRows(sheetName){

  const sheet = getSheet(sheetName);

  const values = sheet.getDataRange().getValues();

  if(values.length<=1){
    return [];
  }

  return values.slice(1);

}

/**
 * Convert row into object
 */
function rowToObject(headers,row){

  let obj={};

  headers.forEach(function(h,i){

      obj[h]=row[i];

  });

  return obj;

}

/**
 * Return all objects
 */
function getObjects(sheetName){

    const headers=getHeaders(sheetName);

    const rows=getRows(sheetName);

    return rows.map(r=>rowToObject(headers,r));

}

/**
 * Format Date yyyy-MM-dd
 */
function formatDate(value){

    if(!value) return "";

    return Utilities.formatDate(
        new Date(value),
        TIMEZONE,
        "yyyy-MM-dd"
    );

}

/**
 * Month Format
 */
function formatMonth(value){

    if(!value) return "";

    return Utilities.formatDate(
        new Date(value),
        TIMEZONE,
        "yyyy-MM"
    );

}

/**
 * Today
 */
function today(){

    return formatDate(new Date());

}

/**
 * Safe Number
 */
function toNumber(value){

    return Number(value)||0;

}

/**
 * Sum
 */
function sum(list,column){

    return list.reduce(function(total,row){

        return total+toNumber(row[column]);

    },0);

}

/**
 * Group By
 */
function groupBy(list,key){

    let result={};

    list.forEach(function(r){

        let k=r[key];

        if(!result[k]){
            result[k]=[];
        }

        result[k].push(r);

    });

    return result;

}

/**
 * Filter Date Range
 */
function filterDateRange(list,dateColumn,from,to){

    if(!from && !to){
        return list;
    }

    return list.filter(function(r){

        let d=formatDate(r[dateColumn]);

        if(from && d<from){
            return false;
        }

        if(to && d>to){
            return false;
        }

        return true;

    });

}

/**
 * Filter Month
 */
function filterMonth(list,dateColumn,month){

    if(!month){
        return list;
    }

    return list.filter(function(r){

        return formatMonth(r[dateColumn])===month;

    });

}

/**
 * Lookup by Key
 */
function lookup(sheetName,keyColumn,keyValue,resultColumn){

    const objects=getObjects(sheetName);

    const row=objects.find(r=>r[keyColumn]==keyValue);

    if(!row){
        return "";
    }

    return row[resultColumn];

}

/*****************************************************
 * Lookup Display Name
 *****************************************************/
/*function lookupName(sheetName, keyColumn, keyValue, resultColumn) {

  if (!keyValue) return "";

  const rows = getObjects(sheetName);

  const row = rows.find(r => r[keyColumn] == keyValue);

  return row ? row[resultColumn] : keyValue;

}*/

/**
 * JSON Success
 */
function success(data){

    return json({
        success:true,
        data:data
    });

}

/**
 * JSON Error
 */
function failure(message){

    return json({
        success:false,
        error:message
    });

}
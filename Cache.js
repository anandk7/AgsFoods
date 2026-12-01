/*****************************************************
 * AGS ERP Analytics API v2
 * Cache.gs
 *
 * Purpose:
 *  - Cache Master Tables
 *  - Cache Lookup Maps
 *  - Avoid repeated sheet reads
 *****************************************************/

/*****************************************************
 * Global Cache
 *****************************************************/
const MASTER_CACHE = {};

const LOOKUP_CACHE = {};


/*****************************************************
 * Get Cached Objects
 *****************************************************/
function getCachedObjects(sheetName) {

  if (MASTER_CACHE[sheetName]) {
    return MASTER_CACHE[sheetName];
  }

  const rows = getObjects(sheetName);

  MASTER_CACHE[sheetName] = rows;

  return rows;
}


/*****************************************************
 * Generic Cached Lookup
 *****************************************************/
function lookupNameCached(
  sheetName,
  keyColumn,
  keyValue,
  resultColumn
) {

  if (!keyValue) return "";

  const cacheKey =
    sheetName +
    "_" +
    keyColumn +
    "_" +
    resultColumn;

  if (!LOOKUP_CACHE[cacheKey]) {

    const map = {};

    getCachedObjects(sheetName)
      .forEach(function (row) {

        map[row[keyColumn]] =
          row[resultColumn];

      });

    LOOKUP_CACHE[cacheKey] = map;

  }

  return (
    LOOKUP_CACHE[cacheKey][keyValue] ||
    keyValue
  );

}


/*****************************************************
 * Category Map
 *****************************************************/
function getCategoryMap() {

  const key = "CATEGORY_MAP";

  if (LOOKUP_CACHE[key]) {
    return LOOKUP_CACHE[key];
  }

  const map = {};

  getCachedObjects("CategoryMaster")
    .forEach(function (row) {

      map[row.CategoryID] =
        row.CategoryName;

    });

  LOOKUP_CACHE[key] = map;

  return map;

}


/*****************************************************
 * Item Map
 *****************************************************/
function getItemMap() {

  const key = "ITEM_MAP";

  if (LOOKUP_CACHE[key]) {
    return LOOKUP_CACHE[key];
  }

  const map = {};

  getCachedObjects("ItemMaster")
    .forEach(function (row) {

      map[row.ItemID] =
        row.ItemName;

    });

  LOOKUP_CACHE[key] = map;

  return map;

}


/*****************************************************
 * Menu Map
 *****************************************************/
function getMenuMap() {

  const key = "MENU_MAP";

  if (LOOKUP_CACHE[key]) {
    return LOOKUP_CACHE[key];
  }

  const map = {};

  getCachedObjects("MenuItems")
    .forEach(function (row) {

      map[row.MenuItemID] =
        row.ItemName;

    });

  LOOKUP_CACHE[key] = map;

  return map;

}


/*****************************************************
 * Employee Map
 *****************************************************/
function getEmployeeMap() {

  const key = "EMPLOYEE_MAP";

  if (LOOKUP_CACHE[key]) {
    return LOOKUP_CACHE[key];
  }

  const map = {};

  getCachedObjects("Employees")
    .forEach(function (row) {

      map[row.EmployeeID] =
        row.Name;

    });

  LOOKUP_CACHE[key] = map;

  return map;

}


/*****************************************************
 * Clear Cache
 * (Useful for testing/debugging)
 *****************************************************/
function clearCache() {

  Object.keys(MASTER_CACHE)
    .forEach(function (k) {

      delete MASTER_CACHE[k];

    });

  Object.keys(LOOKUP_CACHE)
    .forEach(function (k) {

      delete LOOKUP_CACHE[k];

    });

}


/*****************************************************
 * Cache Status
 * (Useful for Health API)
 *****************************************************/
function cacheStatus() {

  return {

    masterTables:
      Object.keys(MASTER_CACHE),

    lookupMaps:
      Object.keys(LOOKUP_CACHE),

    masterCount:
      Object.keys(MASTER_CACHE).length,

    lookupCount:
      Object.keys(LOOKUP_CACHE).length

  };

}
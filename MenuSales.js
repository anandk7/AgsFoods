/*****************************************************
 * AGS ERP Analytics API v2
 * MenuSales.gs
 *****************************************************/

function getMenuSales(params){

    const data = getProduction(params);

    return {

        summary: data.summary,

        menuAnalytics: data.menuAnalytics,

        topProduced: data.topProduced,

        highestWaste: data.highestWaste

    };

}